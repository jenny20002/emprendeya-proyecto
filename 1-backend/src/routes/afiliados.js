const crypto = require('crypto');
const express = require('express');
const { db, mapProducto, PRODUCTO_SELECT } = require('../db');
const { COMISION_AFILIADO, COMISION_PLATAFORMA, redondear, texto } = require('../utils');

const router = express.Router();

function calcularComisiones(precio) {
  const afiliadoMonto = redondear(precio * COMISION_AFILIADO);
  const plataformaMonto = redondear(precio * COMISION_PLATAFORMA);
  return {
    afiliadoPorcentaje: COMISION_AFILIADO * 100,
    plataformaPorcentaje: COMISION_PLATAFORMA * 100,
    afiliadoMonto,
    plataformaMonto,
    totalComisiones: redondear(afiliadoMonto + plataformaMonto),
    netoEmprendedor: redondear(precio - afiliadoMonto - plataformaMonto),
  };
}

router.post('/generar', (req, res) => {
  const idProducto = Number(req.body?.idProducto);
  const nombreAfiliado = texto(req.body?.nombreAfiliado);

  if (!Number.isInteger(idProducto) || idProducto <= 0 || !nombreAfiliado) {
    return res.status(400).json({
      error: 'Indicá idProducto y nombreAfiliado.',
    });
  }

  const producto = db.prepare(`${PRODUCTO_SELECT} WHERE p.id = ?`).get(idProducto);
  if (!producto) {
    return res.status(404).json({ error: 'El producto no existe.' });
  }

  const codigo = `EY${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const base = `${req.protocol}://${req.get('host')}`;
  const enlace = `${base}/r/${codigo}`;
  const comisiones = calcularComisiones(producto.precio);

  db.prepare(
    `INSERT INTO enlaces_afiliados (
       codigo, producto_id, nombre_afiliado, enlace,
       porcentaje_afiliado, porcentaje_plataforma,
       comision_afiliado, comision_plataforma
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    codigo,
    producto.id,
    nombreAfiliado,
    enlace,
    comisiones.afiliadoPorcentaje,
    comisiones.plataformaPorcentaje,
    comisiones.afiliadoMonto,
    comisiones.plataformaMonto
  );

  res.status(201).json({
    codigo,
    enlace,
    nombreAfiliado,
    producto: {
      id: producto.id,
      nombre: producto.nombre,
      precio: producto.precio,
      moneda: 'HNL',
      tipo: producto.tipo,
    },
    comisiones,
  });
});

function resolverEnlace(req, res) {
  const enlace = db
    .prepare('SELECT * FROM enlaces_afiliados WHERE codigo = ?')
    .get(req.params.codigo);
  if (!enlace) {
    return res.status(404).json({ error: 'El enlace de referido no existe.' });
  }

  const producto = db.prepare(`${PRODUCTO_SELECT} WHERE p.id = ?`).get(enlace.producto_id);
  res.json({
    codigo: enlace.codigo,
    nombreAfiliado: enlace.nombre_afiliado,
    producto: mapProducto(producto),
    comisiones: calcularComisiones(producto.precio),
  });
}

module.exports = { router, resolverEnlace, calcularComisiones };
