const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ey-etapa6-'));
fs.writeFileSync(path.join(dir, 'emprendeya.sqlite'), '');
process.env.DATA_DIR = dir;
process.env.UPLOADS_DIR = path.join(dir, 'uploads');

const { app } = require('../server');
const { db } = require('../src/db');
const { registrarPendientes, registrarSiPagada } = require('../src/comisiones');

let base;
let server;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  base = `http://127.0.0.1:${port}`;
});

test.after(() => {
  server.close();
  db.close();
});

async function json(ruta, { method = 'GET', body, cookie, headers = {} } = {}) {
  const respuesta = await fetch(`${base}${ruta}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  const texto = await respuesta.text();
  let data = null;
  if (texto) {
    try {
      data = JSON.parse(texto);
    } catch {
      data = texto;
    }
  }
  const cruda = typeof respuesta.headers.getSetCookie === 'function'
    ? respuesta.headers.getSetCookie()[0]
    : respuesta.headers.get('set-cookie');
  const sesion = cruda ? cruda.split(';')[0] : cookie;
  return { status: respuesta.status, data, cookie: sesion, headers: respuesta.headers };
}

function cuenta(nombre, correo) {
  return json('/api/usuarios', {
    method: 'POST',
    body: { nombre, correo, contraseña: 'secreto12' },
  });
}

test('el catálogo conserva la referencia histórica y no la presenta como reseña verificada', async () => {
  const { status, data } = await json('/api/productos');
  assert.equal(status, 200);
  const cafe = data.find((producto) => producto.nombre === 'Café molido Copán 250 g');
  assert.ok(cafe);
  assert.equal(cafe.resenasVerificadas, 0);
  assert.equal(cafe.calificacion, 0);
  assert.equal(cafe.calificacionHistorica, 4.8);
  assert.equal(cafe.numResenasHistoricas, 126);

  const detalle = await json(`/api/productos/${cafe.id}/resenas`);
  assert.equal(detalle.status, 200);
  assert.equal(detalle.data.resenas.length, 0);
  assert.equal(detalle.data.promedio, 0);
  assert.equal(detalle.data.calificacionHistorica, 4.8);
});

test('un afiliado genera un enlace por producto, la visita abre ese producto y la compra no se duplica', async () => {
  const afiliado = await cuenta('Ana Afiliada', 'ana-afiliada@etapa6.hn');
  assert.equal(afiliado.status, 201);
  const panelVacio = await json('/api/afiliados/yo', { cookie: afiliado.cookie });
  assert.equal(panelVacio.data.registrado, false);

  const inscrito = await json('/api/afiliados/registro', {
    method: 'POST',
    cookie: afiliado.cookie,
    body: { nombre: 'Ana Afiliada' },
  });
  assert.equal(inscrito.status, 201);
  assert.equal(inscrito.data.registrado, true);
  assert.equal(inscrito.data.nombre, 'Ana Afiliada');
  assert.ok(inscrito.data.id);

  const productos = await json('/api/productos');
  const cafe = productos.data.find((producto) => producto.nombre === 'Café molido Copán 250 g');
  const grano = productos.data.find((producto) => producto.nombre === 'Café en grano SHG 454 g');

  const enlace = await json('/api/afiliados/generar', {
    method: 'POST',
    cookie: afiliado.cookie,
    body: { idProducto: cafe.id, nombreAfiliado: 'Ana Afiliada' },
  });
  assert.equal(enlace.status, 201);
  assert.equal(enlace.data.afiliadoId, inscrito.data.id);
  assert.match(enlace.data.enlace, new RegExp(`/r/${enlace.data.codigo}$`));
  assert.equal(enlace.data.comisiones.afiliadoPorcentaje, 2);
  assert.equal(enlace.data.comisiones.plataformaPorcentaje, 8);
  assert.equal(enlace.data.comisiones.afiliadoMonto, 3.7);
  assert.equal(enlace.data.comisiones.plataformaMonto, 14.8);

  const repetido = await json('/api/afiliados/generar', {
    method: 'POST',
    cookie: afiliado.cookie,
    body: { idProducto: cafe.id },
  });
  assert.equal(repetido.status, 200);
  assert.equal(repetido.data.codigo, enlace.data.codigo);

  const visita = await json(`/r/${enlace.data.codigo}`, { headers: { Accept: 'text/html' } });
  assert.equal(visita.status, 302);
  const destino = visita.headers.get('location');
  assert.match(destino, new RegExp(`ref=${enlace.data.codigo}`));
  assert.match(destino, new RegExp(`producto=${cafe.id}`));
  assert.match(destino, /#marketplace$/);

  const visitaJson = await json(`/r/${enlace.data.codigo}`, { headers: { Accept: 'application/json' } });
  assert.equal(visitaJson.status, 200);
  assert.equal(visitaJson.data.producto.id, cafe.id);

  const comprador = await cuenta('Luis Comprador', 'luis-comprador@etapa6.hn');
  const pedido = await json('/api/ordenes', {
    method: 'POST',
    cookie: comprador.cookie,
    body: {
      items: [{ productoId: cafe.id, cantidad: 1 }],
      codigoAfiliado: enlace.data.codigo,
    },
  });
  assert.equal(pedido.status, 201);
  assert.equal(pedido.data.vinoPorAfiliado, true);
  assert.equal(pedido.data.estado, 'pendiente de pago');
  assert.equal(pedido.data.comisiones.afiliadoMonto, 3.7);
  assert.equal(pedido.data.comisiones.plataformaMonto, 14.8);
  assert.equal(pedido.data.comisionesRegistradas, false);

  const filas = db.prepare('SELECT tipo, estado, monto FROM comisiones WHERE orden_id = ? ORDER BY tipo').all(pedido.data.id);
  assert.deepEqual(filas, [
    { tipo: 'afiliado', estado: 'pendiente', monto: 3.7 },
    { tipo: 'plataforma', estado: 'pendiente', monto: 14.8 },
  ]);
  registrarPendientes(pedido.data.id);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM comisiones WHERE orden_id = ?').get(pedido.data.id).total, 2);
  registrarSiPagada(pedido.data.id);
  assert.equal(
    db.prepare(`SELECT estado FROM comisiones WHERE orden_id = ? AND tipo = 'afiliado'`).get(pedido.data.id).estado,
    'pendiente'
  );

  const mezcla = await json('/api/ordenes', {
    method: 'POST',
    cookie: comprador.cookie,
    body: {
      items: [
        { productoId: cafe.id, cantidad: 1 },
        { productoId: grano.id, cantidad: 1 },
      ],
      codigoAfiliado: enlace.data.codigo,
    },
  });
  assert.equal(mezcla.data.total, 525);
  assert.equal(mezcla.data.comisiones.afiliadoMonto, 3.7);
  assert.equal(mezcla.data.comisiones.plataformaMonto, 42);
  assert.equal(mezcla.data.comisiones.baseAfiliado, 185);

  const ajeno = await json('/api/ordenes', {
    method: 'POST',
    cookie: comprador.cookie,
    body: {
      items: [{ productoId: grano.id, cantidad: 1 }],
      codigoAfiliado: enlace.data.codigo,
    },
  });
  assert.equal(ajeno.data.vinoPorAfiliado, false);
  assert.equal(ajeno.data.comisiones.afiliadoMonto, 0);
  assert.equal(ajeno.data.comisiones.plataformaMonto, 27.2);
  assert.match(ajeno.data.avisoAfiliado, /no está en este pedido/);

  const propio = await json('/api/ordenes', {
    method: 'POST',
    cookie: afiliado.cookie,
    body: {
      items: [{ productoId: cafe.id, cantidad: 1 }],
      codigoAfiliado: enlace.data.codigo,
    },
  });
  assert.equal(propio.data.vinoPorAfiliado, false);
  assert.match(propio.data.avisoAfiliado, /propio enlace/);

  const sinCodigo = await json('/api/ordenes', {
    method: 'POST',
    cookie: comprador.cookie,
    body: { items: [{ productoId: cafe.id, cantidad: 1 }] },
  });
  assert.equal(sinCodigo.data.vinoPorAfiliado, false);
  assert.equal(sinCodigo.data.comisiones.afiliadoMonto, 0);
  assert.equal(sinCodigo.data.comisiones.plataformaMonto, 14.8);
  assert.equal(
    db.prepare(`SELECT COUNT(*) AS total FROM comisiones WHERE orden_id = ? AND tipo = 'afiliado'`).get(sinCodigo.data.id).total,
    0
  );

  const pagoRechazado = await json(`/api/ordenes/${pedido.data.id}/estado`, {
    method: 'PATCH',
    cookie: comprador.cookie,
    body: { estado: 'pagado' },
  });
  assert.equal(pagoRechazado.status, 400);

  db.prepare(`UPDATE ordenes SET estado = 'pagado' WHERE id = ?`).run(pedido.data.id);
  registrarSiPagada(pedido.data.id);
  registrarSiPagada(pedido.data.id);
  const confirmadas = db.prepare('SELECT tipo, estado, monto FROM comisiones WHERE orden_id = ? ORDER BY tipo').all(pedido.data.id);
  assert.deepEqual(confirmadas, [
    { tipo: 'afiliado', estado: 'confirmada', monto: 3.7 },
    { tipo: 'plataforma', estado: 'confirmada', monto: 14.8 },
  ]);

  const panel = await json('/api/afiliados/yo', { cookie: afiliado.cookie });
  assert.equal(panel.data.visitas, 2);
  assert.equal(panel.data.enlaces.length, 1);
  assert.equal(panel.data.productosRecomendados[0].nombre, cafe.nombre);
  assert.equal(panel.data.ventasAtribuidas.length, 2);
  assert.equal(panel.data.comisionesPendientes.monto, 3.7);
  assert.equal(panel.data.comisionesPendientes.cantidad, 1);
  assert.equal(panel.data.comisionesConfirmadas.monto, 3.7);
  assert.equal(panel.data.comisionesConfirmadas.cantidad, 1);

  const cancelado = await json(`/api/ordenes/${mezcla.data.id}/estado`, {
    method: 'PATCH',
    cookie: comprador.cookie,
    body: { estado: 'cancelado' },
  });
  assert.equal(cancelado.status, 200);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM comisiones WHERE orden_id = ?').get(mezcla.data.id).total, 0);
  const despues = await json('/api/afiliados/yo', { cookie: afiliado.cookie });
  assert.equal(despues.data.comisionesPendientes.monto, 0);
  assert.equal(despues.data.ventasAtribuidas.length, 1);
});

test('solo quien compró de forma confirmada publica una reseña, y no puede cambiar la de otra persona', async () => {
  const vendedor = await cuenta('Marta Vendedora', 'marta-vendedora@etapa6.hn');
  const tienda = await json('/api/tiendas', {
    method: 'POST',
    cookie: vendedor.cookie,
    body: {
      nombre: 'Taller de prueba etapa 6',
      descripcion: 'Tienda creada para probar reseñas reales.',
      ubicacion: 'Tegucigalpa',
      categoria: 'Artesanías',
    },
  });
  assert.equal(tienda.status, 201);
  const producto = await json('/api/productos', {
    method: 'POST',
    cookie: vendedor.cookie,
    body: {
      tiendaId: tienda.data.id,
      nombre: 'Pieza para reseñar',
      descripcion: 'Pieza de prueba con calificación que el cliente intenta inventar.',
      precio: 100,
      tipo: 'fisico',
      categoria: 'Artesanías',
      imagen: 'https://example.com/pieza.jpg',
      calificacion: 5,
      numResenas: 40,
    },
  });
  assert.equal(producto.status, 201);
  assert.equal(producto.data.calificacion, 0);
  assert.equal(producto.data.resenasVerificadas, 0);
  assert.equal(producto.data.numResenasHistoricas, 0);

  const anonima = await json(`/api/productos/${producto.data.id}/resenas`, {
    method: 'POST',
    body: { calificacion: 5, comentario: 'Sin cuenta' },
  });
  assert.equal(anonima.status, 401);

  const comprador = await cuenta('Rosa Compradora', 'rosa-compradora@etapa6.hn');
  const otro = await cuenta('Otro Usuario', 'otro-usuario@etapa6.hn');
  const sinCompra = await json(`/api/productos/${producto.data.id}/resenas`, {
    method: 'POST',
    cookie: comprador.cookie,
    body: { calificacion: 5, comentario: 'No la compré' },
  });
  assert.equal(sinCompra.status, 403);

  const pedido = await json('/api/ordenes', {
    method: 'POST',
    cookie: comprador.cookie,
    body: { items: [{ productoId: producto.data.id, cantidad: 2 }] },
  });
  assert.equal(pedido.data.comisiones.plataformaMonto, 16);
  assert.equal(pedido.data.comisiones.afiliadoMonto, 0);
  const prematura = await json(`/api/productos/${producto.data.id}/resenas`, {
    method: 'POST',
    cookie: comprador.cookie,
    body: { calificacion: 4, comentario: 'Todavía no está confirmada', ordenId: pedido.data.id },
  });
  assert.equal(prematura.status, 403);

  const confirmado = await json(`/api/ordenes/${pedido.data.id}/estado`, {
    method: 'PATCH',
    cookie: vendedor.cookie,
    body: { estado: 'confirmado' },
  });
  assert.equal(confirmado.status, 200);

  const ajena = await json(`/api/productos/${producto.data.id}/resenas`, {
    method: 'POST',
    cookie: otro.cookie,
    body: { calificacion: 1, comentario: 'No es mi pedido', ordenId: pedido.data.id },
  });
  assert.equal(ajena.status, 403);

  const creada = await json(`/api/productos/${producto.data.id}/resenas`, {
    method: 'POST',
    cookie: comprador.cookie,
    body: { calificacion: 4, comentario: 'Llegó bien y el tejido está firme.', ordenId: pedido.data.id },
  });
  assert.equal(creada.status, 201);
  assert.equal(creada.data.calificacion, 4);
  assert.equal(creada.data.promedio, 4);
  assert.equal(creada.data.numResenas, 1);
  assert.ok(creada.data.createdAt);

  const repetida = await json(`/api/productos/${producto.data.id}/resenas`, {
    method: 'POST',
    cookie: comprador.cookie,
    body: { calificacion: 5, comentario: 'Quiero cambiarla', ordenId: pedido.data.id },
  });
  assert.equal(repetida.status, 409);

  const edicionAjena = await json(`/api/productos/${producto.data.id}/resenas/${creada.data.id}`, {
    method: 'PUT',
    cookie: otro.cookie,
    body: { calificacion: 1, comentario: 'La cambio yo' },
  });
  assert.equal(edicionAjena.status, 403);
  assert.match(edicionAjena.data.error, /otra persona/);

  const lista = await json(`/api/productos/${producto.data.id}/resenas`);
  assert.equal(lista.data.promedio, 4);
  assert.equal(lista.data.numResenas, 1);
  assert.equal(lista.data.resenas.length, 1);
  assert.equal(lista.data.resenas[0].comentario, 'Llegó bien y el tejido está firme.');
  assert.equal(lista.data.resenas[0].createdAt, creada.data.createdAt);

  const publicado = await json(`/api/productos/${producto.data.id}`);
  assert.equal(publicado.status, 404);
  const catalogo = await json('/api/productos');
  const visible = catalogo.data.find((item) => item.id === producto.data.id);
  assert.equal(visible.calificacion, 4);
  assert.equal(visible.resenasVerificadas, 1);
  assert.equal(visible.calificacionHistorica, null);
});
