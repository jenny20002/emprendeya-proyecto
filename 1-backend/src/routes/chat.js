const express = require('express');
const { db, mapMensaje } = require('../db');
const { texto } = require('../utils');

const router = express.Router();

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
  if (!producto) {
    return res.status(404).json({ error: 'El producto no existe.' });
  }

  const mensajes = db
    .prepare(
      `SELECT * FROM mensajes_chat
       WHERE producto_id = ?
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

router.post('/', (req, res) => {
  const productoId = Number(req.body?.productoId);
  const remitente = texto(req.body?.remitente);
  const rol = texto(req.body?.rol).toLowerCase();
  const mensaje = texto(req.body?.mensaje);

  if (!Number.isInteger(productoId) || productoId <= 0 || !remitente || !mensaje) {
    return res.status(400).json({
      error: 'Indicá productoId, remitente, rol (comprador o emprendedor) y mensaje.',
    });
  }
  if (rol !== 'comprador' && rol !== 'emprendedor') {
    return res.status(400).json({ error: 'El rol debe ser "comprador" o "emprendedor".' });
  }

  const producto = db.prepare('SELECT id FROM productos WHERE id = ?').get(productoId);
  if (!producto) {
    return res.status(404).json({ error: 'El producto no existe.' });
  }

  const resultado = db
    .prepare(
      `INSERT INTO mensajes_chat (producto_id, remitente, rol, mensaje)
       VALUES (?, ?, ?, ?)`
    )
    .run(productoId, remitente, rol, mensaje);

  const guardado = db.prepare('SELECT * FROM mensajes_chat WHERE id = ?').get(resultado.lastInsertRowid);
  res.status(201).json(mapMensaje(guardado));
});

module.exports = router;
