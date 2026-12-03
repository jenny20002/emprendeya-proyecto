const express = require('express');
const { db, mapTienda, mapProducto, PRODUCTO_SELECT } = require('../db');
const { exigirAdmin } = require('../auth');
const { texto } = require('../utils');

const router = express.Router();
router.use(exigirAdmin);

function limite(filas) {
  return filas.slice(0, 100);
}

router.get('/usuarios', (_req, res) => {
  const filas = db
    .prepare(
      `SELECT id, nombre, correo, telefono, es_admin, created_at
       FROM usuarios ORDER BY id DESC`
    )
    .all();
  res.json(limite(filas).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    correo: fila.correo,
    telefono: fila.telefono,
    esAdmin: Boolean(fila.es_admin),
    createdAt: fila.created_at,
  })));
});

router.get('/tiendas', (_req, res) => {
  const filas = db.prepare('SELECT * FROM tiendas ORDER BY id DESC').all();
  res.json(limite(filas).map(mapTienda));
});

router.get('/productos', (_req, res) => {
  const filas = db.prepare(`${PRODUCTO_SELECT} ORDER BY p.id DESC`).all();
  res.json(limite(filas).map(mapProducto));
});

router.get('/pedidos', (_req, res) => {
  const filas = db.prepare('SELECT id, comprador, usuario_id, total, estado, created_at FROM ordenes ORDER BY id DESC').all();
  res.json(limite(filas).map((fila) => ({
    id: fila.id,
    comprador: fila.comprador,
    usuarioId: fila.usuario_id,
    total: fila.total,
    moneda: 'HNL',
    estado: fila.estado,
    createdAt: fila.created_at,
  })));
});

router.get('/resenas', (_req, res) => {
  const filas = db
    .prepare(
      `SELECT r.id, r.calificacion, r.comentario, r.created_at, r.producto_id, r.usuario_id,
              p.nombre AS producto, u.nombre AS autor
       FROM resenas r
       JOIN productos p ON p.id = r.producto_id
       JOIN usuarios u ON u.id = r.usuario_id
       ORDER BY r.id DESC`
    )
    .all();
  res.json(limite(filas).map((fila) => ({
    id: fila.id,
    productoId: fila.producto_id,
    producto: fila.producto,
    usuarioId: fila.usuario_id,
    autor: fila.autor,
    calificacion: fila.calificacion,
    comentario: fila.comentario,
    createdAt: fila.created_at,
  })));
});

router.get('/promociones', (_req, res) => {
  const filas = db
    .prepare(
      `SELECT pr.*, p.nombre AS producto, u.nombre AS emprendedor
       FROM promociones pr
       JOIN productos p ON p.id = pr.producto_id
       JOIN usuarios u ON u.id = pr.usuario_id
       ORDER BY pr.id DESC`
    )
    .all();
  res.json(limite(filas).map((fila) => ({
    id: fila.id,
    productoId: fila.producto_id,
    producto: fila.producto,
    emprendedorId: fila.usuario_id,
    emprendedor: fila.emprendedor,
    tipo: fila.tipo,
    inicio: fila.inicio,
    fin: fila.fin,
    estado: fila.estado,
    createdAt: fila.created_at,
  })));
});

router.patch('/promociones/:id', (req, res) => {
  const estado = texto(req.body?.estado);
  if (estado !== 'cancelada' && estado !== 'finalizada') {
    return res.status(400).json({
      error: 'No se activa una campaña sin confirmación de pago. Solo puedes cancelarla o marcarla finalizada.',
    });
  }
  const fila = db.prepare('SELECT id, estado FROM promociones WHERE id = ?').get(req.params.id);
  if (!fila) return res.status(404).json({ error: 'No encontramos esa promoción.' });
  if (fila.estado === 'activa') {
    return res.status(400).json({ error: 'Una campaña activa solo cambia cuando existe el registro de pago que la creó.' });
  }
  db.prepare('UPDATE promociones SET estado = ? WHERE id = ?').run(estado, fila.id);
  res.json({ id: fila.id, estado });
});

router.get('/suscripciones', (_req, res) => {
  const filas = db
    .prepare(
      `SELECT s.*, u.nombre AS usuario, u.correo, p.nombre AS plan, p.precio_mensual
       FROM suscripciones s
       JOIN usuarios u ON u.id = s.usuario_id
       JOIN planes p ON p.codigo = s.plan_codigo
       ORDER BY s.id DESC`
    )
    .all();
  res.json(limite(filas).map((fila) => ({
    id: fila.id,
    usuarioId: fila.usuario_id,
    usuario: fila.usuario,
    correo: fila.correo,
    plan: fila.plan_codigo,
    nombrePlan: fila.plan,
    precioMensual: fila.precio_mensual,
    inicio: fila.inicio,
    vence: fila.vence,
    estado: fila.estado,
    createdAt: fila.created_at,
  })));
});

router.get('/soporte', (_req, res) => {
  const filas = db.prepare('SELECT * FROM mensajes_soporte ORDER BY id DESC').all();
  res.json(limite(filas).map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    correo: fila.correo,
    asunto: fila.asunto,
    mensaje: fila.mensaje,
    estado: fila.estado,
    createdAt: fila.created_at,
  })));
});

router.patch('/soporte/:id', (req, res) => {
  const estado = texto(req.body?.estado);
  if (!['recibido', 'en_atencion', 'cerrado'].includes(estado)) {
    return res.status(400).json({ error: 'El estado de atención no es válido.' });
  }
  const fila = db.prepare('SELECT id FROM mensajes_soporte WHERE id = ?').get(req.params.id);
  if (!fila) return res.status(404).json({ error: 'No encontramos ese mensaje.' });
  db.prepare('UPDATE mensajes_soporte SET estado = ? WHERE id = ?').run(estado, fila.id);
  res.json({ id: fila.id, estado });
});

router.get('/reportes', (_req, res) => {
  function contar(sql) {
    return db.prepare(sql).get().total;
  }
  function porEstado(tabla) {
    return db.prepare(`SELECT estado, COUNT(*) AS total FROM ${tabla} GROUP BY estado`).all();
  }
  res.json({
    usuarios: contar('SELECT COUNT(*) AS total FROM usuarios'),
    tiendas: contar('SELECT COUNT(*) AS total FROM tiendas'),
    productos: contar('SELECT COUNT(*) AS total FROM productos'),
    pedidos: contar('SELECT COUNT(*) AS total FROM ordenes'),
    pedidosPorEstado: porEstado('ordenes'),
    resenas: contar('SELECT COUNT(*) AS total FROM resenas'),
    suscripcionesPorEstado: porEstado('suscripciones'),
    promocionesPorEstado: porEstado('promociones'),
    campanasActivas: contar(
      `SELECT COUNT(*) AS total FROM promociones
       WHERE estado = 'activa' AND datetime(inicio) <= datetime('now') AND datetime(fin) > datetime('now')`
    ),
    soportePorEstado: porEstado('mensajes_soporte'),
    pedidosPagados: contar(`SELECT COUNT(*) AS total FROM ordenes WHERE estado = 'pagado'`),
  });
});

module.exports = router;
