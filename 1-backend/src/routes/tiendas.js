const express = require('express');
const { db, mapTienda } = require('../db');
const { texto } = require('../utils');

const router = express.Router();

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

router.post('/', (req, res) => {
  const nombre = texto(req.body?.nombre);
  const descripcion = texto(req.body?.descripcion);
  const ubicacion = texto(req.body?.ubicacion);
  const categoria = texto(req.body?.categoria);
  const telefono = texto(req.body?.telefono) || null;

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

  const resultado = db
    .prepare(
      `INSERT INTO tiendas (nombre, descripcion, ubicacion, categoria, telefono)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(nombre, descripcion, ubicacion, categoria, telefono);

  const tienda = db.prepare('SELECT * FROM tiendas WHERE id = ?').get(resultado.lastInsertRowid);
  res.status(201).json(mapTienda(tienda));
});

module.exports = router;
