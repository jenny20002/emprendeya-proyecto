const express = require('express');
const { db, mapProducto, PRODUCTO_SELECT, recalcularProducto } = require('../db');
const { ESTADOS_COMPRA_CONFIRMADA, texto, normalizarTipo } = require('../utils');
const { autorizarTienda, exigirSesion } = require('../auth');

const router = express.Router();

router.get('/', (req, res) => {
  const categoria = texto(req.query.categoria);
  const tipo = normalizarTipo(req.query.tipo);

  if (req.query.tipo !== undefined && req.query.tipo !== '' && tipo === undefined) {
    return res.status(400).json({
      error: 'El tipo debe ser "fisico" o "digital".',
    });
  }

  const filtros = [];
  const params = [];
  const tiendaIdFiltro = Number(req.query.tiendaId);
  if (req.query.tiendaId !== undefined && req.query.tiendaId !== '' && (!Number.isInteger(tiendaIdFiltro) || tiendaIdFiltro <= 0)) {
    return res.status(400).json({ error: 'tiendaId inválido.' });
  }
  if (categoria) {
    filtros.push('p.categoria = ? COLLATE NOCASE');
    params.push(categoria);
  }
  if (tipo) {
    filtros.push('p.tipo = ?');
    params.push(tipo);
  }
  if (Number.isInteger(tiendaIdFiltro) && tiendaIdFiltro > 0) {
    filtros.push('p.tienda_id = ?');
    params.push(tiendaIdFiltro);
  }

  const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
  const filas = db
    .prepare(`${PRODUCTO_SELECT} ${where} ORDER BY p.destacado DESC, p.calificacion DESC, p.id`)
    .all(...params);

  res.json(filas.map(mapProducto));
});

router.post('/', (req, res) => {
  const tiendaId = Number(req.body?.tiendaId);
  const nombre = texto(req.body?.nombre);
  const descripcion = texto(req.body?.descripcion);
  const precio = Number(req.body?.precio);
  const tipo = normalizarTipo(req.body?.tipo);
  const categoria = texto(req.body?.categoria);
  const imagen = texto(req.body?.imagen);
  const destacado = req.body?.destacado ? 1 : 0;

  const faltantes = [];
  if (!Number.isInteger(tiendaId) || tiendaId <= 0) faltantes.push('tiendaId');
  if (!nombre) faltantes.push('nombre');
  if (!descripcion) faltantes.push('descripcion');
  if (!Number.isFinite(precio) || precio <= 0) faltantes.push('precio');
  if (!tipo) faltantes.push('tipo');
  if (!categoria) faltantes.push('categoria');
  if (!imagen) faltantes.push('imagen');
  if (faltantes.length) {
    return res.status(400).json({
      error: 'No se pudo publicar el producto. Revisá tiendaId, nombre, descripcion, precio, tipo (fisico o digital), categoria e imagen.',
      campos: faltantes,
    });
  }

  const tienda = db.prepare('SELECT * FROM tiendas WHERE id = ?').get(tiendaId);
  if (!tienda) {
    return res.status(404).json({ error: 'La tienda no existe.' });
  }
  if (tienda.codigo_dueno !== 'SEMILLA' && !autorizarTienda(tienda, req)) {
    return res.status(403).json({ error: 'Para publicar en esta tienda necesitas el acceso de quien la creó.' });
  }

  const resultado = db
    .prepare(
      `INSERT INTO productos (
         tienda_id, nombre, descripcion, precio, tipo, categoria, imagen,
         calificacion, num_resenas, destacado
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      tiendaId,
      nombre,
      descripcion,
      precio,
      tipo,
      categoria,
      imagen,
      0,
      0,
      destacado
    );

  const producto = db.prepare(`${PRODUCTO_SELECT} WHERE p.id = ?`).get(resultado.lastInsertRowid);
  res.status(201).json(mapProducto(producto));
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const actual = db
    .prepare(
      `SELECT p.*, t.codigo_dueno, t.usuario_id
       FROM productos p
       JOIN tiendas t ON t.id = p.tienda_id
       WHERE p.id = ?`
    )
    .get(id);
  if (!actual) return res.status(404).json({ error: 'El producto no existe.' });
  if (!autorizarTienda({ id: actual.tienda_id, codigo_dueno: actual.codigo_dueno, usuario_id: actual.usuario_id }, req)) {
    return res.status(403).json({ error: 'No puedes modificar este producto.' });
  }

  const nombre = texto(req.body?.nombre);
  const descripcion = texto(req.body?.descripcion);
  const precio = Number(req.body?.precio);
  const tipo = normalizarTipo(req.body?.tipo);
  const categoria = texto(req.body?.categoria);
  const imagen = texto(req.body?.imagen) || actual.imagen;
  const destacado = req.body?.destacado ? 1 : 0;
  if (!nombre || !descripcion || !Number.isFinite(precio) || precio <= 0 || !tipo || !categoria) {
    return res.status(400).json({ error: 'Revisa nombre, descripción, precio, tipo y categoría.' });
  }

  db.prepare(
    `UPDATE productos
     SET nombre = ?, descripcion = ?, precio = ?, tipo = ?, categoria = ?, imagen = ?, destacado = ?
     WHERE id = ?`
  ).run(nombre, descripcion, precio, tipo, categoria, imagen, destacado, id);

  res.json(mapProducto(db.prepare(`${PRODUCTO_SELECT} WHERE p.id = ?`).get(id)));
});

const ESTADOS_SQL = ESTADOS_COMPRA_CONFIRMADA.map(() => '?').join(', ');

function compraParaResena(productoId, usuarioId) {
  if (!usuarioId) return null;
  return db
    .prepare(
      `SELECT o.id
       FROM ordenes o
       JOIN orden_items i ON i.orden_id = o.id
       WHERE o.usuario_id = ?
         AND i.producto_id = ?
         AND o.estado IN (${ESTADOS_SQL})
         AND NOT EXISTS (
           SELECT 1 FROM resenas r WHERE r.orden_id = o.id AND r.producto_id = i.producto_id
         )
       ORDER BY o.id DESC
       LIMIT 1`
    )
    .get(usuarioId, productoId, ...ESTADOS_COMPRA_CONFIRMADA);
}

function responderResena(req, res) {
  const resena = db
    .prepare('SELECT * FROM resenas WHERE id = ? AND producto_id = ?')
    .get(req.params.resenaId, req.params.id);
  if (!resena) return res.status(404).json({ error: 'No encontramos esa reseña.' });
  if (Number(resena.usuario_id) !== Number(req.usuario.id)) {
    return res.status(403).json({ error: 'No puedes modificar la valoración de otra persona.' });
  }
  return res.status(403).json({ error: 'Una reseña publicada no se modifica.' });
}

router.get('/:id/resenas', (req, res) => {
  const producto = db
    .prepare(
      `SELECT id, calificacion, num_resenas, calificacion_historica, num_resenas_historicas
       FROM productos WHERE id = ?`
    )
    .get(req.params.id);
  if (!producto) return res.status(404).json({ error: 'El producto no existe.' });
  const filas = db
    .prepare(
      `SELECT r.id, r.calificacion, r.comentario, r.created_at, u.nombre
       FROM resenas r
       JOIN usuarios u ON u.id = r.usuario_id
       WHERE r.producto_id = ?
       ORDER BY r.id DESC`
    )
    .all(producto.id);
  const pendiente = compraParaResena(producto.id, req.usuario?.id);
  res.json({
    promedio: producto.num_resenas > 0 ? producto.calificacion : 0,
    numResenas: producto.num_resenas,
    resenasVerificadas: producto.num_resenas,
    calificacionHistorica: producto.calificacion_historica ?? null,
    numResenasHistoricas: producto.num_resenas_historicas || 0,
    puedeResenar: Boolean(pendiente),
    ordenId: pendiente ? pendiente.id : null,
    resenas: filas.map((fila) => ({
      id: fila.id,
      autor: fila.nombre,
      calificacion: fila.calificacion,
      comentario: fila.comentario,
      createdAt: fila.created_at,
    })),
  });
});

router.post('/:id/resenas', exigirSesion, (req, res) => {
  const producto = db.prepare('SELECT * FROM productos WHERE id = ?').get(req.params.id);
  if (!producto) return res.status(404).json({ error: 'El producto no existe.' });
  const calificacion = Number(req.body?.calificacion);
  const comentario = texto(req.body?.comentario);
  if (!Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5) {
    return res.status(400).json({ error: 'La calificación va de 1 a 5.' });
  }
  if (!comentario) return res.status(400).json({ error: 'Escribe un comentario sobre el producto.' });

  const ordenId = Number(req.body?.ordenId);
  const compra = Number.isInteger(ordenId) && ordenId > 0
    ? db
        .prepare(
          `SELECT o.id
           FROM ordenes o
           JOIN orden_items i ON i.orden_id = o.id
           WHERE o.id = ? AND o.usuario_id = ? AND i.producto_id = ? AND o.estado IN (${ESTADOS_SQL})`
        )
        .get(ordenId, req.usuario.id, producto.id, ...ESTADOS_COMPRA_CONFIRMADA)
    : compraParaResena(producto.id, req.usuario.id);
  if (!compra) {
    return res.status(403).json({ error: 'Solo puedes reseñar un producto de una compra confirmada o pagada.' });
  }
  const repetida = db
    .prepare('SELECT id FROM resenas WHERE orden_id = ? AND producto_id = ?')
    .get(compra.id, producto.id);
  if (repetida) {
    return res.status(409).json({ error: 'Ya dejaste una reseña de esta compra.' });
  }

  const guardar = db.transaction(() => {
    const creada = db
      .prepare(
        `INSERT INTO resenas (producto_id, usuario_id, orden_id, calificacion, comentario)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(producto.id, req.usuario.id, compra.id, calificacion, comentario);
    recalcularProducto(producto.id);
    return creada.lastInsertRowid;
  });

  const id = guardar();
  const fila = db
    .prepare(
      `SELECT r.id, r.calificacion, r.comentario, r.created_at, u.nombre
       FROM resenas r JOIN usuarios u ON u.id = r.usuario_id WHERE r.id = ?`
    )
    .get(id);
  const actualizado = recalcularProducto(producto.id);
  res.status(201).json({
    id: fila.id,
    autor: fila.nombre,
    usuarioId: req.usuario.id,
    calificacion: fila.calificacion,
    comentario: fila.comentario,
    createdAt: fila.created_at,
    promedio: actualizado.promedio,
    numResenas: actualizado.numResenas,
  });
});

router.put('/:id/resenas/:resenaId', exigirSesion, responderResena);
router.patch('/:id/resenas/:resenaId', exigirSesion, responderResena);

module.exports = router;
