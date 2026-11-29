const express = require('express');
const { db, mapProducto, PRODUCTO_SELECT } = require('../db');
const { texto, normalizarTipo } = require('../utils');
const { autorizarTienda } = require('../auth');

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
  const calificacion = req.body?.calificacion === undefined ? 0 : Number(req.body.calificacion);
  const numResenas = req.body?.numResenas === undefined ? 0 : Number(req.body.numResenas);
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

  if (!Number.isFinite(calificacion) || calificacion < 0 || calificacion > 5) {
    return res.status(400).json({ error: 'La calificación debe estar entre 0 y 5.' });
  }
  if (!Number.isInteger(numResenas) || numResenas < 0) {
    return res.status(400).json({ error: 'numResenas debe ser un entero mayor o igual a 0.' });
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
      calificacion,
      numResenas,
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

module.exports = router;
