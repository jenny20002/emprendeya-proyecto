const crypto = require('crypto');
const express = require('express');
const { db, mapTienda } = require('../db');
const { texto } = require('../utils');
const { exigirSesion, autorizarTienda } = require('../auth');

const router = express.Router();

function codigoNuevo() {
  return `TD${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function imagenPublica(valor) {
  const limpio = texto(valor);
  if (!limpio) return null;
  if (limpio.startsWith('/uploads/') && !limpio.includes('..')) return limpio;
  if (/^https:\/\//i.test(limpio)) return limpio;
  return undefined;
}

function infoComercialDe(valor) {
  const limpio = texto(valor);
  if (!limpio) return null;
  return limpio.slice(0, 800);
}

function conAcceso(tienda) {
  return { ...mapTienda(tienda), codigoDueno: tienda.codigo_dueno };
}

function buscarDueno(id) {
  return db.prepare('SELECT * FROM tiendas WHERE id = ?').get(id);
}

router.get('/', (_req, res) => {
  const filas = db
    .prepare(
      `SELECT t.*, COUNT(p.id) AS total_productos
       FROM tiendas t
       LEFT JOIN productos p ON p.tienda_id = t.id
       GROUP BY t.id
       ORDER BY t.nombre COLLATE NOCASE`
    )
    .all();

  res.json(
    filas.map((fila) => ({
      ...mapTienda(fila),
      totalProductos: fila.total_productos,
    }))
  );
});

router.get('/mias', exigirSesion, (req, res) => {
  const filas = db
    .prepare(
      `SELECT t.*, COUNT(p.id) AS total_productos
       FROM tiendas t
       LEFT JOIN productos p ON p.tienda_id = t.id
       WHERE t.usuario_id = ?
       GROUP BY t.id
       ORDER BY t.nombre COLLATE NOCASE`
    )
    .all(req.usuario.id);
  res.json(filas.map((fila) => ({ ...conAcceso(fila), totalProductos: fila.total_productos, vinculada: true })));
});

router.post('/reclamar', (req, res) => {
  const nombre = texto(req.body?.nombre);
  const telefono = texto(req.body?.telefono).replace(/[^\d+]/g, '');
  if (!nombre || !telefono) {
    return res.status(400).json({ error: 'Escribe el nombre de la tienda y el teléfono con el que la creaste.' });
  }

  const candidatas = db.prepare('SELECT * FROM tiendas WHERE nombre = ? COLLATE NOCASE').all(nombre);
  const tienda = candidatas.find((fila) => (fila.telefono || '').replace(/[^\d+]/g, '') === telefono);
  if (!tienda) {
    return res.status(404).json({ error: 'No hay una tienda con ese nombre y teléfono.' });
  }
  if (tienda.codigo_dueno === 'SEMILLA') {
    return res.status(403).json({ error: 'Esta tienda es de ejemplo y no se puede reclamar.' });
  }
  if (tienda.codigo_dueno) {
    return res.status(409).json({
      error: 'Esta tienda ya tiene un acceso. Ábrela desde el mismo navegador donde la creaste.',
    });
  }

  const codigo = codigoNuevo();
  db.prepare('UPDATE tiendas SET codigo_dueno = ? WHERE id = ?').run(codigo, tienda.id);
  res.json(conAcceso({ ...tienda, codigo_dueno: codigo }));
});

router.post('/', exigirSesion, (req, res) => {
  const nombre = texto(req.body?.nombre);
  const descripcion = texto(req.body?.descripcion);
  const ubicacion = texto(req.body?.ubicacion);
  const categoria = texto(req.body?.categoria);
  const telefono = texto(req.body?.telefono) || null;
  const logotipo = imagenPublica(req.body?.logotipo);
  const infoComercial = infoComercialDe(req.body?.infoComercial);
  if (logotipo === undefined) {
    return res.status(400).json({ error: 'El logotipo debe subirse a la plataforma o ser una dirección https.' });
  }

  const faltantes = [];
  if (!nombre) faltantes.push('nombre');
  if (!descripcion) faltantes.push('descripcion');
  if (!ubicacion) faltantes.push('ubicacion');
  if (!categoria) faltantes.push('categoria');
  if (faltantes.length) {
    return res.status(400).json({
      error: 'Faltan datos para crear la tienda.',
      campos: faltantes,
    });
  }

  const codigo = codigoNuevo();
  const resultado = db
    .prepare(
      `INSERT INTO tiendas (nombre, descripcion, ubicacion, categoria, telefono, logotipo, info_comercial, codigo_dueno, usuario_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(nombre, descripcion, ubicacion, categoria, telefono, logotipo, infoComercial, codigo, req.usuario.id);

  const tienda = buscarDueno(resultado.lastInsertRowid);
  res.status(201).json(conAcceso(tienda));
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const tienda = buscarDueno(id);
  if (!tienda) return res.status(404).json({ error: 'La tienda no existe.' });
  if (!autorizarTienda(tienda, req)) {
    return res.status(403).json({ error: 'No puedes modificar esta tienda.' });
  }

  const nombre = texto(req.body?.nombre);
  const descripcion = texto(req.body?.descripcion);
  const ubicacion = texto(req.body?.ubicacion);
  const categoria = texto(req.body?.categoria);
  const telefono = texto(req.body?.telefono) || null;
  const logotipo = req.body?.logotipo === undefined ? tienda.logotipo : imagenPublica(req.body.logotipo);
  const infoComercial = req.body?.infoComercial === undefined ? tienda.info_comercial : infoComercialDe(req.body.infoComercial);
  if (logotipo === undefined) {
    return res.status(400).json({ error: 'El logotipo debe subirse a la plataforma o ser una dirección https.' });
  }
  if (!nombre || !descripcion || !ubicacion || !categoria) {
    return res.status(400).json({ error: 'Completa nombre, descripción, ubicación y categoría.' });
  }

  db.prepare(
    `UPDATE tiendas
     SET nombre = ?, descripcion = ?, ubicacion = ?, categoria = ?, telefono = ?, logotipo = ?, info_comercial = ?
     WHERE id = ?`
  ).run(nombre, descripcion, ubicacion, categoria, telefono, logotipo, infoComercial, id);

  const actualizada = buscarDueno(id);
  res.json({ ...conAcceso(actualizada), vinculada: Boolean(actualizada.usuario_id) });
});

router.post('/:id/vincular', exigirSesion, (req, res) => {
  const id = Number(req.params.id);
  const tienda = buscarDueno(id);
  if (!tienda) return res.status(404).json({ error: 'La tienda no existe.' });
  if (tienda.codigo_dueno === 'SEMILLA') {
    return res.status(403).json({ error: 'Esta tienda es de ejemplo y no se puede vincular.' });
  }
  if (tienda.usuario_id && Number(tienda.usuario_id) !== Number(req.usuario.id)) {
    return res.status(403).json({ error: 'Esta tienda ya pertenece a otra cuenta.' });
  }
  if (!tienda.codigo_dueno || texto(req.body?.codigoDueno) !== tienda.codigo_dueno) {
    return res.status(403).json({ error: 'El código de acceso no coincide con esta tienda.' });
  }
  if (!tienda.usuario_id) {
    db.prepare('UPDATE tiendas SET usuario_id = ? WHERE id = ? AND usuario_id IS NULL').run(req.usuario.id, id);
  }
  res.json({ ...conAcceso(buscarDueno(id)), vinculada: true });
});

module.exports = router;
