const express = require('express');
const { db } = require('../db');
const { texto } = require('../utils');
const {
  hashPassword,
  verificarPassword,
  mapUsuario,
  crearSesion,
  cerrarSesion,
  exigirSesion,
} = require('../auth');

const router = express.Router();

function correoDe(valor) {
  const correo = texto(valor).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return '';
  return correo;
}

function contraseñaValida(valor) {
  return typeof valor === 'string' && valor.length >= 8 && valor.length <= 200;
}

function buscarPorId(id) {
  return db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
}

router.post('/usuarios', (req, res) => {
  const nombre = texto(req.body?.nombre);
  const correo = correoDe(req.body?.correo);
  const telefono = texto(req.body?.telefono) || null;
  const contraseña = req.body?.contraseña;
  if (!nombre || !correo || !contraseñaValida(contraseña)) {
    return res.status(400).json({
      error: 'Escribe tu nombre, un correo válido y una contraseña de al menos 8 caracteres.',
    });
  }
  const existe = db.prepare('SELECT id FROM usuarios WHERE correo = ? COLLATE NOCASE').get(correo);
  if (existe) {
    return res.status(409).json({ error: 'Ya hay una cuenta con ese correo.' });
  }
  const resultado = db
    .prepare(
      `INSERT INTO usuarios (nombre, correo, telefono, password_hash)
       VALUES (?, ?, ?, ?)`
    )
    .run(nombre, correo, telefono, hashPassword(contraseña));
  crearSesion(req, res, resultado.lastInsertRowid);
  res.status(201).json({ usuario: mapUsuario(buscarPorId(resultado.lastInsertRowid)) });
});

router.get('/sesion', (req, res) => {
  res.json({ usuario: req.usuario });
});

router.post('/sesion', (req, res) => {
  const correo = correoDe(req.body?.correo);
  const contraseña = typeof req.body?.contraseña === 'string' ? req.body.contraseña : '';
  const fila = correo
    ? db.prepare('SELECT * FROM usuarios WHERE correo = ? COLLATE NOCASE').get(correo)
    : null;
  if (!fila || !verificarPassword(contraseña, fila.password_hash)) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  }
  db.prepare(`DELETE FROM sesiones WHERE datetime(expires_at) <= datetime('now')`).run();
  crearSesion(req, res, fila.id);
  res.json({ usuario: mapUsuario(fila) });
});

router.delete('/sesion', (req, res) => {
  cerrarSesion(req, res);
  res.json({ ok: true });
});

router.put('/usuarios/yo', exigirSesion, (req, res) => {
  const actual = buscarPorId(req.usuario.id);
  if (!actual) return res.status(401).json({ error: 'Inicia sesión para continuar.' });

  const nombre = texto(req.body?.nombre) || actual.nombre;
  const correo = req.body?.correo === undefined ? actual.correo : correoDe(req.body.correo);
  const telefono = req.body?.telefono === undefined ? actual.telefono : texto(req.body.telefono) || null;
  const foto = req.body?.foto === undefined ? actual.foto : texto(req.body.foto) || null;
  if (!nombre || !correo) {
    return res.status(400).json({ error: 'El nombre y el correo no pueden quedar vacíos.' });
  }
  const otro = db
    .prepare('SELECT id FROM usuarios WHERE correo = ? COLLATE NOCASE AND id <> ?')
    .get(correo, actual.id);
  if (otro) return res.status(409).json({ error: 'Ya hay una cuenta con ese correo.' });

  if (req.body?.contraseñaNueva) {
    if (!verificarPassword(req.body?.contraseñaActual, actual.password_hash)) {
      return res.status(400).json({ error: 'La contraseña actual no coincide.' });
    }
    if (!contraseñaValida(req.body.contraseñaNueva)) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    }
    db.prepare('UPDATE usuarios SET password_hash = ? WHERE id = ?').run(hashPassword(req.body.contraseñaNueva), actual.id);
  }

  db.prepare(
    `UPDATE usuarios SET nombre = ?, correo = ?, telefono = ?, foto = ? WHERE id = ?`
  ).run(nombre, correo, telefono, foto, actual.id);
  res.json({ usuario: mapUsuario(buscarPorId(actual.id)) });
});

module.exports = router;
