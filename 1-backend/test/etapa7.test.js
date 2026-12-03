const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ey-etapa7-'));
fs.writeFileSync(path.join(dir, 'emprendeya.sqlite'), '');
process.env.DATA_DIR = dir;
process.env.UPLOADS_DIR = path.join(dir, 'uploads');
delete process.env.EMPRENDEYA_ADMIN_CORREOS;

const { app } = require('../server');
const { db } = require('../src/db');

let base;
let server;

test.before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
  db.close();
});

async function json(ruta, { method = 'GET', body, cookie } = {}) {
  const respuesta = await fetch(`${base}${ruta}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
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
  return { status: respuesta.status, data, cookie: cruda ? cruda.split(';')[0] : cookie };
}

function cuenta(nombre, correo) {
  return json('/api/usuarios', {
    method: 'POST',
    body: { nombre, correo, contraseña: 'secreto12' },
  });
}

test('los planes se guardan y un pago que no existe no activa la suscripción', async () => {
  const catalogo = await json('/api/planes');
  assert.equal(catalogo.status, 200);
  assert.deepEqual(catalogo.data.map((plan) => plan.precioMensual), [0, 299, 599]);
  assert.ok(catalogo.data.every((plan) => plan.beneficios.length >= 4));

  const anonima = await json('/api/planes', { method: 'POST', body: { plan: 'gratuito' } });
  assert.equal(anonima.status, 401);

  const duena = await cuenta('Eva Planes', 'eva-planes@etapa7.hn');
  const gratis = await json('/api/planes', {
    method: 'POST',
    cookie: duena.cookie,
    body: { plan: 'gratuito' },
  });
  assert.equal(gratis.status, 201);
  assert.equal(gratis.data.estado, 'activa');
  assert.equal(gratis.data.pagada, false);
  assert.ok(gratis.data.inicio);
  assert.equal(gratis.data.vence, null);

  const premium = await json('/api/planes', {
    method: 'POST',
    cookie: duena.cookie,
    body: { plan: 'premium-299' },
  });
  assert.equal(premium.status, 201);
  assert.equal(premium.data.estado, 'pendiente_pago');
  assert.equal(premium.data.pagada, false);
  assert.equal(premium.data.vence, null);

  const demo = await json('/api/planes', {
    method: 'POST',
    cookie: duena.cookie,
    body: { plan: 'premium-599', demostracion: true },
  });
  assert.equal(demo.data.estado, 'demostracion');
  assert.equal(demo.data.esDemostracion, true);
  assert.equal(demo.data.pagada, false);

  const mia = await json('/api/planes/mia', { cookie: duena.cookie });
  assert.equal(mia.data.vigente.plan, 'gratuito');
  assert.equal(mia.data.historial.length, 3);
  assert.equal(db.prepare(`SELECT COUNT(*) AS total FROM suscripciones WHERE estado = 'activa' AND plan_codigo != 'gratuito'`).get().total, 0);
});

test('una campaña sin pago no se publica y el soporte solo confirma lo guardado', async () => {
  const activas = await json('/api/promociones/activas');
  assert.equal(activas.status, 200);
  assert.deepEqual(activas.data, []);

  const duena = await cuenta('Nora Tienda', 'nora-tienda@etapa7.hn');
  const tienda = await json('/api/tiendas', {
    method: 'POST',
    cookie: duena.cookie,
    body: {
      nombre: 'Taller comercial etapa 7',
      descripcion: 'Piezas de prueba para el catálogo.',
      ubicacion: 'Tegucigalpa',
      categoria: 'Artesanías',
      telefono: '+504 9999-0000',
      logotipo: 'https://example.com/logo.png',
      infoComercial: 'Entregas de lunes a viernes. Transferencia bancaria.',
    },
  });
  assert.equal(tienda.status, 201);
  assert.equal(tienda.data.logotipo, 'https://example.com/logo.png');
  assert.match(tienda.data.infoComercial, /Transferencia/);

  const producto = await json('/api/productos', {
    method: 'POST',
    cookie: duena.cookie,
    body: {
      tiendaId: tienda.data.id,
      nombre: 'Pieza sin campaña',
      descripcion: 'No debe aparecer como publicidad pagada.',
      precio: 80,
      tipo: 'fisico',
      categoria: 'Artesanías',
      imagen: 'https://example.com/pieza.jpg',
      destacado: true,
    },
  });
  assert.equal(producto.data.campanaActiva, false);
  assert.equal(producto.data.destacado, false);

  const solicitud = await json('/api/promociones', {
    method: 'POST',
    cookie: duena.cookie,
    body: { productoId: producto.data.id, tipo: 'inicio', dias: 30 },
  });
  assert.equal(solicitud.status, 201);
  assert.equal(solicitud.data.estado, 'pendiente_pago');
  assert.equal(solicitud.data.pagada, false);
  assert.ok(solicitud.data.inicio);
  assert.ok(solicitud.data.fin);

  const demo = await json('/api/promociones', {
    method: 'POST',
    cookie: duena.cookie,
    body: { productoId: producto.data.id, tipo: 'marketplace', demostracion: true },
  });
  assert.equal(demo.data.estado, 'demostracion');
  assert.deepEqual((await json('/api/promociones/activas')).data, []);

  const ajena = await cuenta('Otra Persona', 'otra-persona@etapa7.hn');
  const prohibida = await json('/api/promociones', {
    method: 'POST',
    cookie: ajena.cookie,
    body: { productoId: producto.data.id, tipo: 'inicio' },
  });
  assert.equal(prohibida.status, 403);

  const soporte = await json('/api/soporte', {
    method: 'POST',
    body: {
      nombre: 'Cliente',
      correo: 'cliente@etapa7.hn',
      asunto: 'pedido',
      mensaje: 'Quiero saber el estado de un envío.',
    },
  });
  assert.equal(soporte.status, 201);
  assert.equal(soporte.data.estado, 'recibido');
  assert.ok(soporte.data.id);
  assert.equal(db.prepare('SELECT mensaje FROM mensajes_soporte WHERE id = ?').get(soporte.data.id).mensaje, soporte.data.mensaje);

  const sinPermiso = await json('/api/admin/reportes', { cookie: duena.cookie });
  assert.equal(sinPermiso.status, 403);
  const sinSesion = await json('/api/admin/usuarios');
  assert.equal(sinSesion.status, 401);

  db.prepare('UPDATE usuarios SET es_admin = 1 WHERE correo = ?').run('nora-tienda@etapa7.hn');
  const reporte = await json('/api/admin/reportes', { cookie: duena.cookie });
  assert.equal(reporte.status, 200);
  assert.equal(reporte.data.campanasActivas, 0);
  assert.equal(reporte.data.pedidosPagados, 0);
  assert.ok(reporte.data.usuarios >= 2);
  assert.ok(reporte.data.suscripcionesPorEstado.some((fila) => fila.estado === 'pendiente_pago' || fila.estado === 'demostracion' || fila.total >= 0));

  const promociones = await json('/api/admin/promociones', { cookie: duena.cookie });
  assert.ok(promociones.data.some((fila) => fila.id === solicitud.data.id && fila.estado === 'pendiente_pago'));
  const activar = await json(`/api/admin/promociones/${solicitud.data.id}`, {
    method: 'PATCH',
    cookie: duena.cookie,
    body: { estado: 'activa' },
  });
  assert.equal(activar.status, 400);
  const cancelar = await json(`/api/admin/promociones/${solicitud.data.id}`, {
    method: 'PATCH',
    cookie: duena.cookie,
    body: { estado: 'cancelada' },
  });
  assert.equal(cancelar.status, 200);
  assert.equal(db.prepare('SELECT estado FROM promociones WHERE id = ?').get(solicitud.data.id).estado, 'cancelada');

  const mensajes = await json('/api/admin/soporte', { cookie: duena.cookie });
  assert.ok(mensajes.data.some((fila) => fila.id === soporte.data.id));
  const usuarios = await json('/api/admin/usuarios', { cookie: duena.cookie });
  assert.ok(usuarios.data.some((fila) => fila.correo === 'nora-tienda@etapa7.hn' && fila.esAdmin));
  assert.equal((await json('/api/admin/tiendas', { cookie: ajena.cookie })).status, 403);
});
