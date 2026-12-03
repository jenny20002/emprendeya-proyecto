const express = require('express');
const { db } = require('../db');
const { exigirSesion } = require('../auth');
const { texto } = require('../utils');

const router = express.Router();

function mapPlan(fila) {
  return {
    codigo: fila.codigo,
    nombre: fila.nombre,
    precioMensual: fila.precio_mensual,
    moneda: 'HNL',
    descripcion: fila.descripcion,
    beneficios: JSON.parse(fila.beneficios),
    requierePago: fila.precio_mensual > 0,
  };
}

function mapSuscripcion(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    usuarioId: fila.usuario_id,
    plan: fila.plan_codigo,
    nombrePlan: fila.nombre_plan,
    precioMensual: fila.precio_mensual,
    inicio: fila.inicio,
    vence: fila.vence,
    estado: fila.estado,
    pagada: fila.estado === 'activa' && fila.precio_mensual > 0,
    esDemostracion: fila.estado === 'demostracion',
    createdAt: fila.created_at,
  };
}

const SUSCRIPCION_SELECT = `
  SELECT s.*, p.nombre AS nombre_plan, p.precio_mensual
  FROM suscripciones s
  JOIN planes p ON p.codigo = s.plan_codigo
`;

function anotar(suscripcionId, usuarioId, plan, estado, nota) {
  db.prepare(
    `INSERT INTO suscripcion_historial (suscripcion_id, usuario_id, plan_codigo, estado, nota)
     VALUES (?, ?, ?, ?, ?)`
  ).run(suscripcionId, usuarioId, plan, estado, nota);
}

router.get('/', (_req, res) => {
  const filas = db.prepare('SELECT * FROM planes ORDER BY precio_mensual, codigo').all();
  res.json(filas.map(mapPlan));
});

router.get('/mia', exigirSesion, (req, res) => {
  const filas = db.prepare(`${SUSCRIPCION_SELECT} WHERE s.usuario_id = ? ORDER BY s.id DESC`).all(req.usuario.id);
  const historial = db
    .prepare(
      `SELECT h.*, p.nombre AS nombre_plan
       FROM suscripcion_historial h
       JOIN planes p ON p.codigo = h.plan_codigo
       WHERE h.usuario_id = ?
       ORDER BY h.id DESC`
    )
    .all(req.usuario.id)
    .map((fila) => ({
      id: fila.id,
      suscripcionId: fila.suscripcion_id,
      plan: fila.plan_codigo,
      nombrePlan: fila.nombre_plan,
      estado: fila.estado,
      nota: fila.nota,
      createdAt: fila.created_at,
    }));
  const vigente = filas.find((fila) => fila.estado === 'activa') || null;
  res.json({
    vigente: mapSuscripcion(vigente),
    suscripciones: filas.map(mapSuscripcion),
    historial,
  });
});

router.post('/', exigirSesion, (req, res) => {
  const codigo = texto(req.body?.plan);
  const demostracion = req.body?.demostracion === true;
  const plan = codigo ? db.prepare('SELECT * FROM planes WHERE codigo = ?').get(codigo) : null;
  if (!plan) return res.status(400).json({ error: 'Elige uno de los planes publicados.' });

  if (plan.precio_mensual === 0) {
    const previa = db
      .prepare(`${SUSCRIPCION_SELECT} WHERE s.usuario_id = ? AND s.plan_codigo = ? AND s.estado = 'activa'`)
      .get(req.usuario.id, plan.codigo);
    if (previa) return res.json(mapSuscripcion(previa));
    const creada = db
      .prepare(
        `INSERT INTO suscripciones (usuario_id, plan_codigo, estado) VALUES (?, ?, 'activa')`
      )
      .run(req.usuario.id, plan.codigo);
    anotar(creada.lastInsertRowid, req.usuario.id, plan.codigo, 'activa', 'Plan gratuito activado. No requiere pago.');
    return res.status(201).json(mapSuscripcion(db.prepare(`${SUSCRIPCION_SELECT} WHERE s.id = ?`).get(creada.lastInsertRowid)));
  }

  const estado = demostracion ? 'demostracion' : 'pendiente_pago';
  const previa = db
    .prepare(`${SUSCRIPCION_SELECT} WHERE s.usuario_id = ? AND s.plan_codigo = ? AND s.estado = ?`)
    .get(req.usuario.id, plan.codigo, estado);
  if (previa) return res.json(mapSuscripcion(previa));

  const nota = demostracion
    ? 'Demostración identificada. No es un pago ni activa el plan.'
    : 'Solicitud guardada. El plan no se activa porque no hay una confirmación de pago.';
  const creada = db
    .prepare(`INSERT INTO suscripciones (usuario_id, plan_codigo, vence, estado) VALUES (?, ?, NULL, ?)`)
    .run(req.usuario.id, plan.codigo, estado);
  anotar(creada.lastInsertRowid, req.usuario.id, plan.codigo, estado, nota);
  res.status(201).json(mapSuscripcion(db.prepare(`${SUSCRIPCION_SELECT} WHERE s.id = ?`).get(creada.lastInsertRowid)));
});

module.exports = router;
