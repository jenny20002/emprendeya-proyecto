const express = require('express');
const { db } = require('../db');
const { COMISION_PLATAFORMA, redondear, texto } = require('../utils');

const router = express.Router();

router.post('/', (req, res) => {
  const items = req.body?.items;
  const comprador = texto(req.body?.comprador) || null;
  const codigoAfiliado = texto(req.body?.codigoAfiliado) || null;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      error: 'El carrito debe incluir al menos un producto en items.',
    });
  }

  let enlace = null;
  if (codigoAfiliado) {
    enlace = db
      .prepare('SELECT * FROM enlaces_afiliados WHERE codigo = ?')
      .get(codigoAfiliado);
    if (!enlace) {
      return res.status(400).json({ error: 'El código de afiliado no existe.' });
    }
  }

  const buscarProducto = db.prepare('SELECT id, nombre, precio FROM productos WHERE id = ?');
  const lineas = [];

  for (const item of items) {
    const productoId = Number(item?.productoId);
    const cantidad = Number(item?.cantidad);
    if (!Number.isInteger(productoId) || productoId <= 0 || !Number.isInteger(cantidad) || cantidad <= 0) {
      return res.status(400).json({
        error: 'Cada item necesita productoId y cantidad (enteros mayores a 0).',
      });
    }

    const producto = buscarProducto.get(productoId);
    if (!producto) {
      return res.status(404).json({ error: `El producto ${productoId} no existe.` });
    }

    lineas.push({
      productoId: producto.id,
      nombre: producto.nombre,
      cantidad,
      precioUnitario: producto.precio,
      subtotal: redondear(producto.precio * cantidad),
    });
  }

  const total = redondear(lineas.reduce((suma, linea) => suma + linea.subtotal, 0));
  const baseAfiliado = enlace
    ? redondear(
        lineas
          .filter((linea) => linea.productoId === enlace.producto_id)
          .reduce((suma, linea) => suma + linea.subtotal, 0)
      )
    : 0;
  const comisionAfiliado = redondear(baseAfiliado * (enlace ? enlace.porcentaje_afiliado / 100 : 0));
  const comisionPlataforma = redondear(total * COMISION_PLATAFORMA);

  const crear = db.transaction(() => {
    const orden = db
      .prepare(
        `INSERT INTO ordenes (
           comprador, total, comision_afiliado, comision_plataforma,
           codigo_afiliado, vino_por_afiliado, usuario_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        comprador || req.usuario?.nombre || null,
        total,
        comisionAfiliado,
        comisionPlataforma,
        codigoAfiliado,
        enlace ? 1 : 0,
        req.usuario ? req.usuario.id : null
      );

    const insertarItem = db.prepare(
      `INSERT INTO orden_items (
         orden_id, producto_id, nombre_producto, cantidad, precio_unitario, subtotal
       ) VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const linea of lineas) {
      insertarItem.run(
        orden.lastInsertRowid,
        linea.productoId,
        linea.nombre,
        linea.cantidad,
        linea.precioUnitario,
        linea.subtotal
      );
    }
    return orden.lastInsertRowid;
  });

  const ordenId = crear();
  const guardada = db.prepare('SELECT * FROM ordenes WHERE id = ?').get(ordenId);

  res.status(201).json({
    id: guardada.id,
    comprador: guardada.comprador,
    items: lineas.map((linea) => ({
      productoId: linea.productoId,
      nombre: linea.nombre,
      cantidad: linea.cantidad,
      precioUnitario: linea.precioUnitario,
      subtotal: linea.subtotal,
    })),
    total: guardada.total,
    moneda: 'HNL',
    vinoPorAfiliado: Boolean(guardada.vino_por_afiliado),
    codigoAfiliado: guardada.codigo_afiliado,
    nombreAfiliado: enlace ? enlace.nombre_afiliado : null,
    comisiones: {
      afiliadoPorcentaje: enlace ? enlace.porcentaje_afiliado : 0,
      plataformaPorcentaje: COMISION_PLATAFORMA * 100,
      afiliadoMonto: guardada.comision_afiliado,
      plataformaMonto: guardada.comision_plataforma,
      baseAfiliado,
      netoEmprendedor: redondear(total - guardada.comision_afiliado - guardada.comision_plataforma),
    },
    estado: guardada.estado,
    createdAt: guardada.created_at,
  });
});

module.exports = router;
