const crypto = require('crypto');
const express = require('express');
const { db, mapProducto, PRODUCTO_SELECT } = require('../db');
const { exigirSesion } = require('../auth');
const { COMISION_AFILIADO, COMISION_PLATAFORMA, redondear, texto } = require('../utils');

const router = express.Router();

function calcularComisiones(precio) {
  const afiliadoMonto = redondear(precio * COMISION_AFILIADO);
  const plataformaMonto = redondear(precio * COMISION_PLATAFORMA);
  return {
    afiliadoPorcentaje: COMISION_AFILIADO * 100,
    plataformaPorcentaje: COMISION_PLATAFORMA * 100,
    afiliadoMonto,
    plataformaMonto,
    totalComisiones: redondear(afiliadoMonto + plataformaMonto),
    netoEmprendedor: redondear(precio - afiliadoMonto - plataformaMonto),
  };
}

function origenDe(req) {
  return `${req.protocol}://${req.get('host')}`;
}

function asegurarAfiliado(usuario, nombre) {
  const visible = texto(nombre) || usuario.nombre;
  const previo = db.prepare('SELECT * FROM afiliados WHERE usuario_id = ?').get(usuario.id);
  if (previo) {
    if (texto(nombre) && texto(nombre) !== previo.nombre) {
      db.prepare('UPDATE afiliados SET nombre = ? WHERE id = ?').run(visible, previo.id);
      return db.prepare('SELECT * FROM afiliados WHERE id = ?').get(previo.id);
    }
    return previo;
  }
  const creado = db
    .prepare('INSERT INTO afiliados (usuario_id, nombre) VALUES (?, ?)')
    .run(usuario.id, visible);
  return db.prepare('SELECT * FROM afiliados WHERE id = ?').get(creado.lastInsertRowid);
}

function respuestaEnlace(fila, producto) {
  return {
    afiliadoId: fila.afiliado_id,
    codigo: fila.codigo,
    enlace: fila.enlace,
    nombreAfiliado: fila.nombre_afiliado,
    usuarioId: fila.usuario_id,
    producto: {
      id: producto.id,
      nombre: producto.nombre,
      precio: producto.precio,
      moneda: 'HNL',
      tipo: producto.tipo,
    },
    comisiones: calcularComisiones(producto.precio),
  };
}

function mapCompra(compra) {
  return {
    ordenId: compra.id,
    estado: compra.estado,
    total: compra.total,
    producto: compra.producto_nombre,
    comisionAfiliado: compra.comision_afiliado,
    registrada: compra.estado_comision === 'confirmada',
    definitiva: compra.estado_comision === 'confirmada',
    createdAt: compra.created_at,
  };
}

function panelDe(usuarioId) {
  const afiliado = db.prepare('SELECT * FROM afiliados WHERE usuario_id = ?').get(usuarioId);
  if (!afiliado) return { registrado: false };

  const enlaces = db
    .prepare(
      `SELECT e.*, p.nombre AS producto_nombre, p.precio AS producto_precio,
              (SELECT COUNT(*) FROM visitas_afiliado v WHERE v.enlace_id = e.id) AS visitas
       FROM enlaces_afiliados e
       JOIN productos p ON p.id = e.producto_id
       WHERE e.usuario_id = ?
       ORDER BY e.id DESC`
    )
    .all(usuarioId);

  const comprasDe = db.prepare(
    `SELECT o.id, o.estado, o.total, o.comision_afiliado, o.created_at, p.nombre AS producto_nombre,
            (SELECT c.estado FROM comisiones c WHERE c.orden_id = o.id AND c.tipo = 'afiliado') AS estado_comision
     FROM ordenes o
     JOIN productos p ON p.id = ?
     WHERE o.enlace_id = ? AND o.estado != 'cancelado'
     ORDER BY o.id DESC`
  );

  const enlacesRespuesta = enlaces.map((fila) => ({
    id: fila.id,
    codigo: fila.codigo,
    enlace: fila.enlace,
    productoId: fila.producto_id,
    producto: fila.producto_nombre,
    precio: fila.producto_precio,
    visitas: fila.visitas,
    compras: comprasDe.all(fila.producto_id, fila.id).map(mapCompra),
  }));

  const ventas = db
    .prepare(
      `SELECT o.id, o.estado, o.total, o.comision_afiliado, o.created_at, p.nombre AS producto_nombre,
              (SELECT c.estado FROM comisiones c WHERE c.orden_id = o.id AND c.tipo = 'afiliado') AS estado_comision
       FROM ordenes o
       JOIN enlaces_afiliados e ON e.id = o.enlace_id
       JOIN productos p ON p.id = e.producto_id
       WHERE e.usuario_id = ? AND o.vino_por_afiliado = 1 AND o.estado != 'cancelado'
       ORDER BY o.id DESC`
    )
    .all(usuarioId)
    .map(mapCompra);

  const resumen = db.prepare(
    `SELECT estado, COUNT(*) AS cantidad, COALESCE(SUM(monto), 0) AS monto
     FROM comisiones
     WHERE tipo = 'afiliado' AND usuario_id = ?
     GROUP BY estado`
  ).all(usuarioId);
  const porEstado = Object.fromEntries(resumen.map((fila) => [fila.estado, fila]));
  const detalle = db
    .prepare(
      `SELECT c.id, c.orden_id, c.porcentaje, c.base, c.monto, c.estado, c.created_at, p.nombre AS producto_nombre
       FROM comisiones c
       LEFT JOIN enlaces_afiliados e ON e.id = c.enlace_id
       LEFT JOIN productos p ON p.id = e.producto_id
       WHERE c.tipo = 'afiliado' AND c.usuario_id = ?
       ORDER BY c.id DESC`
    )
    .all(usuarioId)
    .map((fila) => ({
      id: fila.id,
      ordenId: fila.orden_id,
      producto: fila.producto_nombre,
      porcentaje: fila.porcentaje,
      base: fila.base,
      monto: fila.monto,
      estado: fila.estado,
      createdAt: fila.created_at,
    }));

  function bloque(estado) {
    const fila = porEstado[estado] || { cantidad: 0, monto: 0 };
    return {
      cantidad: fila.cantidad,
      monto: redondear(fila.monto),
      items: detalle.filter((item) => item.estado === estado),
    };
  }

  return {
    registrado: true,
    id: afiliado.id,
    nombre: afiliado.nombre,
    usuarioId: afiliado.usuario_id,
    enlaces: enlacesRespuesta,
    productosRecomendados: enlacesRespuesta.map((enlace) => ({
      id: enlace.productoId,
      nombre: enlace.producto,
      precio: enlace.precio,
      codigo: enlace.codigo,
      visitas: enlace.visitas,
      ventas: enlace.compras.length,
    })),
    visitas: enlacesRespuesta.reduce((suma, enlace) => suma + enlace.visitas, 0),
    ventasAtribuidas: ventas,
    comisionesPendientes: bloque('pendiente'),
    comisionesConfirmadas: bloque('confirmada'),
  };
}

router.post('/registro', exigirSesion, (req, res) => {
  const afiliado = asegurarAfiliado(req.usuario, req.body?.nombre);
  res.status(201).json(panelDe(afiliado.usuario_id));
});

router.get('/yo', exigirSesion, (req, res) => {
  res.json(panelDe(req.usuario.id));
});

router.post('/generar', exigirSesion, (req, res) => {
  const idProducto = Number(req.body?.idProducto);
  if (!Number.isInteger(idProducto) || idProducto <= 0) {
    return res.status(400).json({ error: 'Indicá el producto para el enlace.' });
  }

  const producto = db.prepare(`${PRODUCTO_SELECT} WHERE p.id = ?`).get(idProducto);
  if (!producto) return res.status(404).json({ error: 'El producto no existe.' });

  const afiliado = asegurarAfiliado(req.usuario, req.body?.nombreAfiliado);
  const previo = db
    .prepare('SELECT * FROM enlaces_afiliados WHERE usuario_id = ? AND producto_id = ?')
    .get(req.usuario.id, producto.id);
  if (previo) return res.status(200).json(respuestaEnlace(previo, producto));

  const codigo = `EY${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const enlace = `${origenDe(req)}/r/${codigo}`;
  const comisiones = calcularComisiones(producto.precio);
  const nombre = afiliado.nombre;

  db.prepare(
    `INSERT INTO enlaces_afiliados (
       codigo, producto_id, usuario_id, afiliado_id, nombre_afiliado, enlace,
       porcentaje_afiliado, porcentaje_plataforma,
       comision_afiliado, comision_plataforma
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    codigo,
    producto.id,
    req.usuario.id,
    afiliado.id,
    nombre,
    enlace,
    comisiones.afiliadoPorcentaje,
    comisiones.plataformaPorcentaje,
    comisiones.afiliadoMonto,
    comisiones.plataformaMonto
  );

  const creado = db.prepare('SELECT * FROM enlaces_afiliados WHERE codigo = ?').get(codigo);
  res.status(201).json(respuestaEnlace(creado, producto));
});

router.get('/mios', exigirSesion, (req, res) => {
  const enlaces = db
    .prepare(
      `SELECT e.*, p.nombre AS producto_nombre,
              (SELECT COUNT(*) FROM visitas_afiliado v WHERE v.enlace_id = e.id) AS visitas
       FROM enlaces_afiliados e
       JOIN productos p ON p.id = e.producto_id
       WHERE e.usuario_id = ?
       ORDER BY e.id DESC`
    )
    .all(req.usuario.id);

  const comprasDe = db.prepare(
    `SELECT o.id, o.estado, o.total, o.comision_afiliado, o.created_at,
            (SELECT c.estado FROM comisiones c WHERE c.orden_id = o.id AND c.tipo = 'afiliado') AS estado_comision
     FROM ordenes o
     WHERE o.enlace_id = ?
     ORDER BY o.id DESC`
  );

  res.json(enlaces.map((fila) => ({
    id: fila.id,
    codigo: fila.codigo,
    enlace: fila.enlace,
    productoId: fila.producto_id,
    producto: fila.producto_nombre,
    visitas: fila.visitas,
    compras: comprasDe.all(fila.id).map((compra) => ({
      ordenId: compra.id,
      estado: compra.estado,
      total: compra.total,
      comisionAfiliado: compra.comision_afiliado,
      registrada: compra.estado_comision === 'confirmada',
      definitiva: compra.estado_comision === 'confirmada',
      createdAt: compra.created_at,
    })),
  })));
});

router.get('/comisiones', exigirSesion, (req, res) => {
  const filas = db
    .prepare(
      `SELECT c.*, p.nombre AS producto_nombre
       FROM comisiones c
       LEFT JOIN enlaces_afiliados e ON e.id = c.enlace_id
       LEFT JOIN productos p ON p.id = e.producto_id
       WHERE c.tipo = 'afiliado' AND c.usuario_id = ?
       ORDER BY c.id DESC`
    )
    .all(req.usuario.id);
  res.json(filas.map((fila) => ({
    id: fila.id,
    ordenId: fila.orden_id,
    producto: fila.producto_nombre,
    porcentaje: fila.porcentaje,
    base: fila.base,
    monto: fila.monto,
    estado: fila.estado,
    createdAt: fila.created_at,
  })));
});

function resolverEnlace(req, res) {
  const enlace = db
    .prepare('SELECT * FROM enlaces_afiliados WHERE codigo = ?')
    .get(req.params.codigo);
  if (!enlace) {
    return res.status(404).json({ error: 'El enlace de referido no existe.' });
  }

  db.prepare('INSERT INTO visitas_afiliado (enlace_id) VALUES (?)').run(enlace.id);
  const producto = db.prepare(`${PRODUCTO_SELECT} WHERE p.id = ?`).get(enlace.producto_id);
  if ((req.get('accept') || '').includes('text/html')) {
    const destino = `${origenDe(req)}/?ref=${encodeURIComponent(enlace.codigo)}&producto=${enlace.producto_id}#marketplace`;
    return res.redirect(302, destino);
  }

  res.json({
    codigo: enlace.codigo,
    nombreAfiliado: enlace.nombre_afiliado,
    producto: mapProducto(producto),
    comisiones: calcularComisiones(producto.precio),
  });
}

module.exports = { router, resolverEnlace, calcularComisiones };
