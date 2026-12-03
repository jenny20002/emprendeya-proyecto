const express = require('express');
const { db } = require('../db');
const { texto } = require('../utils');

const router = express.Router();

function correoDe(valor) {
  const correo = texto(valor).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return '';
  return correo;
}

function mapMensaje(fila) {
  return {
    id: fila.id,
    nombre: fila.nombre,
    correo: fila.correo,
    asunto: fila.asunto,
    mensaje: fila.mensaje,
    estado: fila.estado,
    createdAt: fila.created_at,
  };
}

router.post('/', (req, res) => {
  const nombre = texto(req.body?.nombre);
  const correo = correoDe(req.body?.correo);
  const asunto = texto(req.body?.asunto).slice(0, 120);
  const mensaje = texto(req.body?.mensaje);
  if (!nombre || !correo || !asunto || !mensaje) {
    return res.status(400).json({ error: 'Escribe nombre, un correo válido, el asunto y el mensaje.' });
  }
  if (mensaje.length > 4000) {
    return res.status(400).json({ error: 'El mensaje es demasiado largo.' });
  }
  const creada = db
    .prepare(
      `INSERT INTO mensajes_soporte (nombre, correo, asunto, mensaje, estado)
       VALUES (?, ?, ?, ?, 'recibido')`
    )
    .run(nombre, correo, asunto, mensaje);
  const fila = db.prepare('SELECT * FROM mensajes_soporte WHERE id = ?').get(creada.lastInsertRowid);
  res.status(201).json(mapMensaje(fila));
});

module.exports = router;
