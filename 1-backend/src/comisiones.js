const { db } = require('./db');
const { COMISION_AFILIADO, COMISION_PLATAFORMA, redondear } = require('./utils');

function filasDe(ordenId) {
  return db.prepare('SELECT * FROM comisiones WHERE orden_id = ? ORDER BY id').all(ordenId);
}

function insertarFilas(orden, estado) {
  const enlace = orden.enlace_id
    ? db.prepare('SELECT * FROM enlaces_afiliados WHERE id = ?').get(orden.enlace_id)
    : null;
  const items = db.prepare('SELECT * FROM orden_items WHERE orden_id = ?').all(orden.id);
  const baseAfiliado = enlace
    ? redondear(
        items
          .filter((item) => item.producto_id === enlace.producto_id)
          .reduce((suma, item) => suma + item.subtotal, 0)
      )
    : 0;
  const insertar = db.prepare(
    `INSERT INTO comisiones (orden_id, enlace_id, usuario_id, tipo, porcentaje, base, monto, estado)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  if (orden.comision_plataforma > 0) {
    insertar.run(
      orden.id,
      enlace ? enlace.id : null,
      null,
      'plataforma',
      COMISION_PLATAFORMA * 100,
      orden.total,
      orden.comision_plataforma,
      estado
    );
  }
  if (enlace && orden.comision_afiliado > 0 && baseAfiliado > 0) {
    insertar.run(
      orden.id,
      enlace.id,
      enlace.usuario_id,
      'afiliado',
      enlace.porcentaje_afiliado || COMISION_AFILIADO * 100,
      baseAfiliado,
      orden.comision_afiliado,
      estado
    );
  }
}

function registrarPendientes(ordenId) {
  const orden = db.prepare('SELECT * FROM ordenes WHERE id = ?').get(ordenId);
  if (!orden || orden.estado === 'cancelado') return [];
  if (filasDe(orden.id).length) return filasDe(orden.id);
  insertarFilas(orden, 'pendiente');
  return filasDe(orden.id);
}

function registrarSiPagada(ordenId) {
  const orden = db.prepare('SELECT * FROM ordenes WHERE id = ?').get(ordenId);
  if (!orden || orden.estado !== 'pagado') return filasDe(ordenId);
  if (!filasDe(orden.id).length) insertarFilas(orden, 'confirmada');
  db.prepare(`UPDATE comisiones SET estado = 'confirmada' WHERE orden_id = ?`).run(orden.id);
  return filasDe(orden.id);
}

function anularComisiones(ordenId) {
  db.prepare('DELETE FROM comisiones WHERE orden_id = ?').run(ordenId);
}

module.exports = { registrarPendientes, registrarSiPagada, anularComisiones };
