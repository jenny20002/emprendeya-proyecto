const express = require('express');
const { db, mapProducto, PRODUCTO_SELECT } = require('../db');
const { exigirSesion } = require('../auth');
const { texto } = require('../utils');

const router = express.Router();
const TIPOS = ['inicio', 'marketplace'];

function mapPromocion(fila) {
  return {
    id: fila.id,
    productoId: fila.producto_id,
    producto: fila.producto_nombre,
    emprendedorId: fila.usuario_id,
    tipo: fila.tipo,
    inicio: fila.inicio,
    fin: fila.fin,
    estado: fila.estado,
    pagada: fila.estado === 'activa',
    esDemostracion: fila.estado === 'demostracion',
    createdAt: fila.created_at,
  };
}

const SELECT = `
  SELECT pr.*, p.nombre AS producto_nombre
  FROM promociones pr
  JOIN productos p ON p.id = pr.producto_id
`;

router.get('/activas', (_req, res) => {
  const filas = db
    .prepare(
      `${SELECT}
       WHERE pr.estado = 'activa'
         AND datetime(pr.inicio) <= datetime('now')
         AND datetime(pr.fin) > datetime('now')
       ORDER BY pr.id DESC`
    )
    .all();
  const productos = filas.map((fila) => {
    const producto = db.prepare(`${PRODUCTO_SELECT} WHERE p.id = ?`).get(fila.producto_id);
    return { promocion: mapPromocion(fila), producto: mapProducto(producto) };
  });
  res.json(productos);
});

router.get('/mias', exigirSesion, (req, res) => {
  const filas = db.prepare(`${SELECT} WHERE pr.usuario_id = ? ORDER BY pr.id DESC`).all(req.usuario.id);
  res.json(filas.map(mapPromocion));
});

router.post('/', exigirSesion, (req, res) => {
  const productoId = Number(req.body?.productoId);
  const tipo = texto(req.body?.tipo);
  const dias = Number(req.body?.dias === undefined ? 30 : req.body.dias);
  const demostracion = req.body?.demostracion === true;
  if (!Number.isInteger(productoId) || productoId <= 0) {
    return res.status(400).json({ error: 'Indica el producto que quieres promocionar.' });
  }
  if (!TIPOS.includes(tipo)) {
    return res.status(400).json({ error: 'El tipo de promoción es inicio o marketplace.' });
  }
  if (!Number.isInteger(dias) || dias < 1 || dias > 90) {
    return res.status(400).json({ error: 'La duración va de 1 a 90 días.' });
  }

  const producto = db
    .prepare(
      `SELECT p.id, t.usuario_id
       FROM productos p
       JOIN tiendas t ON t.id = p.tienda_id
       WHERE p.id = ?`
    )
    .get(productoId);
  if (!producto) return res.status(404).json({ error: 'El producto no existe.' });
  if (!producto.usuario_id || Number(producto.usuario_id) !== Number(req.usuario.id)) {
    return res.status(403).json({ error: 'Solo quien administra la tienda puede solicitar la promoción.' });
  }

  const estado = demostracion ? 'demostracion' : 'pendiente_pago';
  const previa = db
    .prepare(
      `SELECT pr.*, p.nombre AS producto_nombre
       FROM promociones pr
       JOIN productos p ON p.id = pr.producto_id
       WHERE pr.producto_id = ? AND pr.usuario_id = ? AND pr.tipo = ? AND pr.estado = ?`
    )
    .get(productoId, req.usuario.id, tipo, estado);
  if (previa) return res.json(mapPromocion(previa));

  const creada = db
    .prepare(
      `INSERT INTO promociones (producto_id, usuario_id, tipo, inicio, fin, estado)
       VALUES (?, ?, ?, datetime('now'), datetime('now', ?), ?)`
    )
    .run(productoId, req.usuario.id, tipo, `+${dias} days`, estado);
  const fila = db.prepare(`${SELECT} WHERE pr.id = ?`).get(creada.lastInsertRowid);
  res.status(201).json(mapPromocion(fila));
});

module.exports = router;
