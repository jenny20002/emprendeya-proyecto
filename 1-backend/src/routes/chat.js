const express = require('express');
const { db, mapMensaje } = require('../db');
const { exigirSesion } = require('../auth');

const router = express.Router();

const MENSAJES = `
  SELECT * FROM mensajes_chat
  WHERE conversacion_id = ?
  ORDER BY datetime(created_at), id
`;

function destinoDe({ productoId, tiendaId }) {
  if (productoId) {
    const producto = db
      .prepare(
        `SELECT p.id, p.nombre, p.tienda_id, t.nombre AS tienda_nombre, t.usuario_id
         FROM productos p
         JOIN tiendas t ON t.id = p.tienda_id
         WHERE p.id = ?`
      )
      .get(productoId);
    if (!producto) return null;
    return {
      productoId: producto.id,
      productoNombre: producto.nombre,
      tiendaId: producto.tienda_id,
      tiendaNombre: producto.tienda_nombre,
      duenoId: producto.usuario_id,
    };
  }
  const tienda = db.prepare('SELECT id, nombre, usuario_id FROM tiendas WHERE id = ?').get(tiendaId);
  if (!tienda) return null;
  return {
    productoId: null,
    productoNombre: null,
    tiendaId: tienda.id,
    tiendaNombre: tienda.nombre,
    duenoId: tienda.usuario_id,
  };
}

function filaConversacion(id) {
  return db
    .prepare(
      `SELECT c.*, t.nombre AS tienda_nombre, t.usuario_id AS dueno_id, p.nombre AS producto_nombre,
              u.nombre AS comprador_nombre
       FROM conversaciones c
       JOIN tiendas t ON t.id = c.tienda_id
       JOIN usuarios u ON u.id = c.comprador_id
       LEFT JOIN productos p ON p.id = c.producto_id
       WHERE c.id = ?`
    )
    .get(id);
}

function mapConversacion(row) {
  return {
    id: row.id,
    tiendaId: row.tienda_id,
    tienda: row.tienda_nombre,
    productoId: row.producto_id,
    producto: row.producto_nombre,
    compradorId: row.comprador_id,
    comprador: row.comprador_nombre,
    duenoId: row.dueno_id,
    createdAt: row.created_at,
    ultimoMensaje: row.ultimo_mensaje || null,
  };
}

function papel(conversacion, usuario) {
  if (!usuario || !conversacion) return null;
  if (Number(conversacion.comprador_id) === Number(usuario.id)) return 'comprador';
  if (conversacion.dueno_id && Number(conversacion.dueno_id) === Number(usuario.id)) return 'emprendedor';
  return null;
}

function buscarConversacion(destino, compradorId) {
  if (destino.productoId) {
    return db
      .prepare('SELECT id FROM conversaciones WHERE producto_id = ? AND comprador_id = ?')
      .get(destino.productoId, compradorId);
  }
  return db
    .prepare('SELECT id FROM conversaciones WHERE tienda_id = ? AND producto_id IS NULL AND comprador_id = ?')
    .get(destino.tiendaId, compradorId);
}

function abrirConversacion(destino, compradorId) {
  const existente = buscarConversacion(destino, compradorId);
  if (existente) return filaConversacion(existente.id);
  const creado = db
    .prepare(
      `INSERT INTO conversaciones (tienda_id, producto_id, comprador_id)
       VALUES (?, ?, ?)`
    )
    .run(destino.tiendaId, destino.productoId, compradorId);
  return filaConversacion(creado.lastInsertRowid);
}

router.get('/conversaciones', exigirSesion, (req, res) => {
  const productoId = Number(req.query.productoId);
  const tiendaId = Number(req.query.tiendaId);
  const filtros = ['(c.comprador_id = ? OR t.usuario_id = ?)'];
  const params = [req.usuario.id, req.usuario.id];
  if (Number.isInteger(productoId) && productoId > 0) {
    filtros.push('c.producto_id = ?');
    params.push(productoId);
  }
  if (Number.isInteger(tiendaId) && tiendaId > 0) {
    filtros.push('c.tienda_id = ?');
    params.push(tiendaId);
  }
  const filas = db
    .prepare(
      `SELECT c.*, t.nombre AS tienda_nombre, t.usuario_id AS dueno_id, p.nombre AS producto_nombre,
              u.nombre AS comprador_nombre,
              (SELECT m.mensaje FROM mensajes_chat m WHERE m.conversacion_id = c.id ORDER BY m.id DESC LIMIT 1) AS ultimo_mensaje
       FROM conversaciones c
       JOIN tiendas t ON t.id = c.tienda_id
       JOIN usuarios u ON u.id = c.comprador_id
       LEFT JOIN productos p ON p.id = c.producto_id
       WHERE ${filtros.join(' AND ')}
       ORDER BY c.id DESC`
    )
    .all(...params);
  res.json(filas.map(mapConversacion));
});

router.get('/conversaciones/actual', exigirSesion, (req, res) => {
  const productoId = Number(req.query.productoId);
  const tiendaId = Number(req.query.tiendaId);
  const destino = destinoDe({
    productoId: Number.isInteger(productoId) && productoId > 0 ? productoId : null,
    tiendaId: Number.isInteger(tiendaId) && tiendaId > 0 ? tiendaId : null,
  });
  if (!destino) return res.status(404).json({ error: 'No encontramos el producto o la tienda.' });
  if (destino.duenoId && Number(destino.duenoId) === Number(req.usuario.id)) {
    const filas = db
      .prepare(
        `SELECT c.*, t.nombre AS tienda_nombre, t.usuario_id AS dueno_id, p.nombre AS producto_nombre,
                u.nombre AS comprador_nombre,
                (SELECT m.mensaje FROM mensajes_chat m WHERE m.conversacion_id = c.id ORDER BY m.id DESC LIMIT 1) AS ultimo_mensaje
         FROM conversaciones c
         JOIN tiendas t ON t.id = c.tienda_id
         JOIN usuarios u ON u.id = c.comprador_id
         LEFT JOIN productos p ON p.id = c.producto_id
         WHERE t.usuario_id = ? AND ${destino.productoId ? 'c.producto_id = ?' : 'c.tienda_id = ? AND c.producto_id IS NULL'}
         ORDER BY c.id DESC`
      )
      .all(req.usuario.id, destino.productoId || destino.tiendaId);
    return res.json({ participaComo: 'emprendedor', conversaciones: filas.map(mapConversacion) });
  }
  const hallada = buscarConversacion(destino, req.usuario.id);
  res.json({
    participaComo: 'comprador',
    conversacion: hallada ? mapConversacion(filaConversacion(hallada.id)) : null,
    duenoVinculado: Boolean(destino.duenoId),
  });
});

router.post('/conversaciones', exigirSesion, (req, res) => {
  const productoId = Number(req.body?.productoId);
  const tiendaId = Number(req.body?.tiendaId);
  const destino = destinoDe({
    productoId: Number.isInteger(productoId) && productoId > 0 ? productoId : null,
    tiendaId: Number.isInteger(tiendaId) && tiendaId > 0 ? tiendaId : null,
  });
  if (!destino) return res.status(404).json({ error: 'No encontramos el producto o la tienda.' });
  if (destino.duenoId && Number(destino.duenoId) === Number(req.usuario.id)) {
    return res.status(400).json({ error: 'Esta tienda es tuya. Abre los mensajes que ya te enviaron.' });
  }
  const conversacion = abrirConversacion(destino, req.usuario.id);
  res.status(201).json({
    conversacion: mapConversacion(conversacion),
    participaComo: 'comprador',
    duenoVinculado: Boolean(destino.duenoId),
  });
});

router.get('/conversaciones/:id', exigirSesion, (req, res) => {
  const conversacion = filaConversacion(Number(req.params.id));
  const como = papel(conversacion, req.usuario);
  if (!conversacion || !como) return res.status(404).json({ error: 'No encontramos esa conversación.' });
  const mensajes = db.prepare(MENSAJES).all(conversacion.id).map(mapMensaje);
  res.json({
    conversacion: mapConversacion(conversacion),
    participaComo: como,
    duenoVinculado: Boolean(conversacion.dueno_id),
    mensajes,
  });
});

router.post('/conversaciones/:id/mensajes', exigirSesion, (req, res) => {
  const conversacion = filaConversacion(Number(req.params.id));
  const como = papel(conversacion, req.usuario);
  if (!conversacion || !como) return res.status(404).json({ error: 'No encontramos esa conversación.' });
  const mensaje = typeof req.body?.mensaje === 'string' ? req.body.mensaje.trim() : '';
  if (!mensaje) return res.status(400).json({ error: 'Escribe un mensaje.' });
  if (como === 'emprendedor' && !conversacion.dueno_id) {
    return res.status(403).json({ error: 'Esta tienda todavía no tiene una cuenta vinculada.' });
  }
  const resultado = db
    .prepare(
      `INSERT INTO mensajes_chat (producto_id, remitente, rol, mensaje, conversacion_id, usuario_id)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(conversacion.producto_id, req.usuario.nombre, como, mensaje, conversacion.id, req.usuario.id);
  const guardado = db.prepare('SELECT * FROM mensajes_chat WHERE id = ?').get(resultado.lastInsertRowid);
  res.status(201).json(mapMensaje(guardado));
});

router.get('/:productoId', (req, res) => {
  const productoId = Number(req.params.productoId);
  if (!Number.isInteger(productoId) || productoId <= 0) {
    return res.status(400).json({ error: 'productoId inválido.' });
  }
  const producto = db
    .prepare(
      `SELECT p.id, p.nombre, t.nombre AS tienda
       FROM productos p
       JOIN tiendas t ON t.id = p.tienda_id
       WHERE p.id = ?`
    )
    .get(productoId);
  if (!producto) return res.status(404).json({ error: 'El producto no existe.' });
  const mensajes = db
    .prepare(
      `SELECT * FROM mensajes_chat
       WHERE producto_id = ? AND conversacion_id IS NULL
       ORDER BY datetime(created_at), id`
    )
    .all(productoId)
    .map(mapMensaje);
  res.json({
    productoId: producto.id,
    producto: producto.nombre,
    tienda: producto.tienda,
    mensajes,
  });
});

router.post('/', exigirSesion, (req, res) => {
  const productoId = Number(req.body?.productoId);
  const tiendaId = Number(req.body?.tiendaId);
  const mensaje = typeof req.body?.mensaje === 'string' ? req.body.mensaje.trim() : '';
  if (!mensaje) return res.status(400).json({ error: 'Escribe un mensaje.' });
  const destino = destinoDe({
    productoId: Number.isInteger(productoId) && productoId > 0 ? productoId : null,
    tiendaId: Number.isInteger(tiendaId) && tiendaId > 0 ? tiendaId : null,
  });
  if (!destino) return res.status(404).json({ error: 'No encontramos el producto o la tienda.' });
  if (destino.duenoId && Number(destino.duenoId) === Number(req.usuario.id)) {
    return res.status(400).json({ error: 'Responde desde la conversación del comprador.' });
  }
  const conversacion = abrirConversacion(destino, req.usuario.id);
  const resultado = db
    .prepare(
      `INSERT INTO mensajes_chat (producto_id, remitente, rol, mensaje, conversacion_id, usuario_id)
       VALUES (?, ?, 'comprador', ?, ?, ?)`
    )
    .run(conversacion.producto_id, req.usuario.nombre, mensaje, conversacion.id, req.usuario.id);
  const guardado = db.prepare('SELECT * FROM mensajes_chat WHERE id = ?').get(resultado.lastInsertRowid);
  res.status(201).json({ ...mapMensaje(guardado), conversacionId: conversacion.id });
});

module.exports = router;
