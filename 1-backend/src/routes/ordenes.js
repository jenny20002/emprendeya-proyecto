const crypto = require('crypto');
const express = require('express');
const { db } = require('../db');
const { exigirSesion } = require('../auth');
const { anularComisiones, registrarPendientes, registrarSiPagada } = require('../comisiones');
const { COMISION_PLATAFORMA, redondear, texto } = require('../utils');

const router = express.Router();

const ESTADOS = [
  'pendiente',
  'pendiente de pago',
  'pagado',
  'confirmado',
  'preparando',
  'enviado',
  'entregado',
  'cancelado',
];
const ESTADOS_EMPRENDEDOR = ['confirmado', 'preparando', 'enviado', 'entregado', 'cancelado'];
const ESTADOS_CON_ENTREGA = ['pagado', 'confirmado', 'preparando', 'enviado', 'entregado'];

function itemsDe(ordenId) {
  return db
    .prepare(
      `SELECT i.*, t.nombre AS tienda_nombre, t.usuario_id AS dueno_id
       FROM orden_items i
       LEFT JOIN tiendas t ON t.id = i.tienda_id
       WHERE i.orden_id = ?
       ORDER BY i.id`
    )
    .all(ordenId)
    .map((fila) => ({
      id: fila.id,
      productoId: fila.producto_id,
      nombre: fila.nombre_producto,
      descripcion: fila.descripcion,
      tipo: fila.tipo,
      tiendaId: fila.tienda_id,
      tienda: fila.tienda_nombre,
      duenoId: fila.dueno_id,
      cantidad: fila.cantidad,
      precioUnitario: fila.precio_unitario,
      subtotal: fila.subtotal,
    }));
}

function mapOrden(fila, usuario, alcance) {
  const todas = itemsDe(fila.id);
  const lineas = alcance === 'tienda'
    ? todas.filter((linea) => Number(linea.duenoId) === Number(usuario?.id))
    : todas;
  const total = alcance === 'tienda'
    ? redondear(lineas.reduce((suma, linea) => suma + linea.subtotal, 0))
    : fila.total;
  const actualizar = puedeActualizar(todas, fila, usuario);
  return {
    id: fila.id,
    comprador: fila.comprador,
    usuarioId: fila.usuario_id,
    items: lineas.map((linea) => ({
      id: linea.id,
      productoId: linea.productoId,
      nombre: linea.nombre,
      descripcion: linea.descripcion,
      tipo: linea.tipo,
      tiendaId: linea.tiendaId,
      tienda: linea.tienda,
      cantidad: linea.cantidad,
      precioUnitario: linea.precioUnitario,
      subtotal: linea.subtotal,
    })),
    total,
    moneda: 'HNL',
    vinoPorAfiliado: alcance === 'tienda' && !actualizar ? false : Boolean(fila.vino_por_afiliado),
    codigoAfiliado: alcance === 'tienda' && !actualizar ? null : fila.codigo_afiliado,
    comisiones: alcance === 'tienda' && !actualizar ? null : {
      plataformaPorcentaje: COMISION_PLATAFORMA * 100,
      afiliadoMonto: fila.comision_afiliado,
      plataformaMonto: fila.comision_plataforma,
      netoEmprendedor: redondear(fila.total - fila.comision_afiliado - fila.comision_plataforma),
    },
    estado: fila.estado,
    comisionesRegistradas: Boolean(
      db.prepare(`SELECT 1 FROM comisiones WHERE orden_id = ? AND estado = 'confirmada' LIMIT 1`).get(fila.id)
    ),
    avisoAfiliado: null,
    puedeActualizar: actualizar,
    createdAt: fila.created_at,
  };
}

function puedeActualizar(lineas, fila, usuario) {
  const duenos = [...new Set(lineas.map((linea) => linea.duenoId).filter(Boolean))];
  if (!usuario || duenos.length !== 1) return false;
  const tiendas = new Set(lineas.map((linea) => linea.tiendaId).filter(Boolean));
  const sinDueno = lineas.some((linea) => linea.tiendaId && !linea.duenoId);
  if (sinDueno || tiendas.size === 0) return false;
  return Number(duenos[0]) === Number(usuario.id) && lineas.every((linea) => Number(linea.duenoId) === Number(usuario.id));
}

function ordenVisible(fila, usuario) {
  if (!fila || !usuario) return false;
  if (Number(fila.usuario_id) === Number(usuario.id)) return true;
  const lineas = itemsDe(fila.id);
  return lineas.some((linea) => linea.duenoId && Number(linea.duenoId) === Number(usuario.id));
}

router.post('/', exigirSesion, (req, res) => {
  const items = req.body?.items;
  const comprador = texto(req.body?.comprador) || req.usuario.nombre;
  const codigoAfiliado = texto(req.body?.codigoAfiliado) || null;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      error: 'El carrito debe incluir al menos un producto en items.',
    });
  }

  let enlace = null;
  let avisoAfiliado = null;
  if (codigoAfiliado) {
    enlace = db
      .prepare('SELECT * FROM enlaces_afiliados WHERE codigo = ?')
      .get(codigoAfiliado);
    if (!enlace) {
      return res.status(400).json({ error: 'El código de afiliado no existe.' });
    }
    if (enlace.usuario_id && Number(enlace.usuario_id) === Number(req.usuario.id)) {
      avisoAfiliado = 'Tu propio enlace no atribuye la compra.';
      enlace = null;
    }
  }

  const buscarProducto = db.prepare(
    `SELECT p.id, p.nombre, p.descripcion, p.precio, p.tipo, p.tienda_id
     FROM productos p
     WHERE p.id = ?`
  );
  const lineas = [];

  for (const item of items) {
    const productoId = Number(item?.productoId);
    const cantidad = Number(item?.cantidad);
    if (!Number.isInteger(productoId) || productoId <= 0 || !Number.isInteger(cantidad) || cantidad <= 0) {
      return res.status(400).json({
        error: 'Cada item necesita productoId y cantidad (enteros mayores a 0).',
      });
    }

    const producto = buscarProducto.get(productoId);
    if (!producto) {
      return res.status(404).json({ error: `El producto ${productoId} no existe.` });
    }

    lineas.push({
      productoId: producto.id,
      nombre: producto.nombre,
      descripcion: producto.descripcion,
      tipo: producto.tipo,
      tiendaId: producto.tienda_id,
      cantidad,
      precioUnitario: producto.precio,
      subtotal: redondear(producto.precio * cantidad),
    });
  }

  const total = redondear(lineas.reduce((suma, linea) => suma + linea.subtotal, 0));
  let baseAfiliado = enlace
    ? redondear(
        lineas
          .filter((linea) => linea.productoId === enlace.producto_id)
          .reduce((suma, linea) => suma + linea.subtotal, 0)
      )
    : 0;
  if (enlace && baseAfiliado <= 0) {
    avisoAfiliado = 'El código corresponde a un producto que no está en este pedido, así que la venta no se atribuye.';
    enlace = null;
    baseAfiliado = 0;
  }
  const comisionAfiliado = redondear(baseAfiliado * (enlace ? enlace.porcentaje_afiliado / 100 : 0));
  const comisionPlataforma = redondear(total * COMISION_PLATAFORMA);

  const crear = db.transaction(() => {
    const orden = db
      .prepare(
        `INSERT INTO ordenes (
           comprador, total, comision_afiliado, comision_plataforma,
           codigo_afiliado, vino_por_afiliado, usuario_id, enlace_id, estado
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pendiente de pago')`
      )
      .run(
        comprador,
        total,
        comisionAfiliado,
        comisionPlataforma,
        enlace ? codigoAfiliado : null,
        enlace ? 1 : 0,
        req.usuario.id,
        enlace ? enlace.id : null
      );

    const insertarItem = db.prepare(
      `INSERT INTO orden_items (
         orden_id, producto_id, nombre_producto, descripcion, tipo, tienda_id,
         cantidad, precio_unitario, subtotal
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertarEntrega = db.prepare(
      'INSERT INTO entregas_digitales (orden_item_id, token_hash) VALUES (?, ?)'
    );
    for (const linea of lineas) {
      const guardado = insertarItem.run(
        orden.lastInsertRowid,
        linea.productoId,
        linea.nombre,
        linea.descripcion,
        linea.tipo,
        linea.tiendaId,
        linea.cantidad,
        linea.precioUnitario,
        linea.subtotal
      );
      if (linea.tipo === 'digital') {
        const token = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        insertarEntrega.run(guardado.lastInsertRowid, tokenHash);
      }
    }
    registrarPendientes(orden.lastInsertRowid);
    return orden.lastInsertRowid;
  });

  const ordenId = crear();
  const guardada = db.prepare('SELECT * FROM ordenes WHERE id = ?').get(ordenId);
  const respuesta = mapOrden(guardada, req.usuario);
  respuesta.nombreAfiliado = enlace ? enlace.nombre_afiliado : null;
  respuesta.comisiones.afiliadoPorcentaje = enlace ? enlace.porcentaje_afiliado : 0;
  respuesta.comisiones.baseAfiliado = baseAfiliado;
  respuesta.avisoAfiliado = avisoAfiliado;
  res.status(201).json(respuesta);
});

router.get('/mias', exigirSesion, (req, res) => {
  const filas = db
    .prepare('SELECT * FROM ordenes WHERE usuario_id = ? ORDER BY id DESC')
    .all(req.usuario.id);
  res.json(filas.map((fila) => mapOrden(fila, req.usuario)));
});

router.get('/recibidas', exigirSesion, (req, res) => {
  const filas = db
    .prepare(
      `SELECT DISTINCT o.*
       FROM ordenes o
       JOIN orden_items i ON i.orden_id = o.id
       JOIN tiendas t ON t.id = i.tienda_id
       WHERE t.usuario_id = ?
       ORDER BY o.id DESC`
    )
    .all(req.usuario.id);
  res.json(filas.map((fila) => mapOrden(fila, req.usuario, 'tienda')));
});

router.get('/:id', exigirSesion, (req, res) => {
  const fila = db.prepare('SELECT * FROM ordenes WHERE id = ?').get(req.params.id);
  if (!ordenVisible(fila, req.usuario)) {
    return res.status(404).json({ error: 'No encontramos ese pedido.' });
  }
  const alcance = Number(fila.usuario_id) === Number(req.usuario.id) ? 'comprador' : 'tienda';
  res.json(mapOrden(fila, req.usuario, alcance));
});

router.patch('/:id/estado', exigirSesion, (req, res) => {
  const estado = texto(req.body?.estado);
  if (estado === 'pagado' || estado === 'pagada') {
    return res.status(400).json({
      error: 'No hay un proveedor de pagos configurado. El pedido sigue pendiente de pago hasta una confirmación real.',
    });
  }
  if (!ESTADOS.includes(estado) || estado === 'pendiente' || estado === 'pendiente de pago') {
    return res.status(400).json({ error: 'Ese estado no se puede asignar.' });
  }

  const fila = db.prepare('SELECT * FROM ordenes WHERE id = ?').get(req.params.id);
  if (!fila) return res.status(404).json({ error: 'No encontramos ese pedido.' });
  const lineas = itemsDe(fila.id);
  const esComprador = Number(fila.usuario_id) === Number(req.usuario.id);
  const esDueno = puedeActualizar(lineas, fila, req.usuario);
  if (!esComprador && !esDueno) {
    return res.status(404).json({ error: 'No encontramos ese pedido.' });
  }
  if (fila.estado === 'cancelado' || fila.estado === 'entregado') {
    return res.status(400).json({ error: 'Este pedido ya no admite otro estado.' });
  }

  if (esComprador && !esDueno) {
    if (estado !== 'cancelado' || fila.estado === 'enviado') {
      return res.status(403).json({ error: 'Solo puedes cancelar tu pedido antes de que salga.' });
    }
  } else if (!ESTADOS_EMPRENDEDOR.includes(estado)) {
    return res.status(403).json({ error: 'No puedes asignar ese estado.' });
  }

  db.prepare('UPDATE ordenes SET estado = ? WHERE id = ?').run(estado, fila.id);
  if (estado === 'cancelado') anularComisiones(fila.id);
  if (estado === 'pagado') registrarSiPagada(fila.id);
  const actualizada = db.prepare('SELECT * FROM ordenes WHERE id = ?').get(fila.id);
  const alcance = Number(actualizada.usuario_id) === Number(req.usuario.id) ? 'comprador' : 'tienda';
  res.json(mapOrden(actualizada, req.usuario, alcance));
});

router.get('/:id/items/:itemId/entrega', exigirSesion, (req, res) => {
  const fila = db.prepare('SELECT * FROM ordenes WHERE id = ?').get(req.params.id);
  if (!fila || Number(fila.usuario_id) !== Number(req.usuario.id)) {
    return res.status(404).json({ error: 'No encontramos ese pedido.' });
  }
  const item = db
    .prepare('SELECT * FROM orden_items WHERE id = ? AND orden_id = ?')
    .get(req.params.itemId, fila.id);
  if (!item) return res.status(404).json({ error: 'No encontramos ese producto en el pedido.' });
  if (item.tipo !== 'digital') {
    return res.status(400).json({ error: 'Este producto se entrega en físico.' });
  }
  const entrega = db.prepare('SELECT id FROM entregas_digitales WHERE orden_item_id = ?').get(item.id);
  if (!entrega) {
    return res.status(404).json({ error: 'Este pedido no tiene una entrega digital preparada.' });
  }
  if (!ESTADOS_CON_ENTREGA.includes(fila.estado)) {
    return res.status(403).json({
      error: 'El contenido digital se entrega cuando exista una confirmación real del pago.',
      estado: fila.estado,
    });
  }
  res.json({
    ordenId: fila.id,
    itemId: item.id,
    nombre: item.nombre_producto,
    descripcion: item.descripcion,
    tipo: item.tipo,
    cantidad: item.cantidad,
  });
});

module.exports = router;
