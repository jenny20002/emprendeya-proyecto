const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ey-etapa8-'));
fs.writeFileSync(path.join(dir, 'emprendeya.sqlite'), '');
process.env.DATA_DIR = dir;
process.env.UPLOADS_DIR = path.join(dir, 'uploads');

const { app } = require('../server');
const { db } = require('../src/db');

let base;
let server;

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

test('el chat es privado, la subida exige sesión y los datos siguen después de cerrar la base', async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  const sinArchivo = await fetch(`${base}/api/imagenes`, { method: 'POST' });
  assert.equal(sinArchivo.status, 401);

  const ana = await json('/api/usuarios', {
    method: 'POST',
    body: { nombre: 'Ana Revisión', correo: 'ana-revision@etapa8.hn', contraseña: 'secreto12' },
  });
  const otro = await json('/api/usuarios', {
    method: 'POST',
    body: { nombre: 'Otro Revisor', correo: 'otro-revision@etapa8.hn', contraseña: 'secreto12' },
  });
  const productos = await json('/api/productos');
  const producto = productos.data[0];

  const conversacion = await json('/api/chat/conversaciones', {
    method: 'POST',
    cookie: ana.cookie,
    body: { productoId: producto.id },
  });
  assert.equal(conversacion.status, 201);
  const mensaje = await json(`/api/chat/conversaciones/${conversacion.data.conversacion.id}/mensajes`, {
    method: 'POST',
    cookie: ana.cookie,
    body: { mensaje: '¿Sigue disponible?' },
  });
  assert.equal(mensaje.status, 201);

  const ajeno = await json(`/api/chat/conversaciones/${conversacion.data.conversacion.id}`, { cookie: otro.cookie });
  assert.equal(ajeno.status, 404);
  const listaAjena = await json('/api/chat/conversaciones', { cookie: otro.cookie });
  assert.equal(listaAjena.data.some((item) => item.id === conversacion.data.conversacion.id), false);

  const pedido = await json('/api/ordenes', {
    method: 'POST',
    cookie: ana.cookie,
    body: { items: [{ productoId: producto.id, cantidad: 1 }] },
  });
  assert.equal(pedido.status, 201);
  const soporte = await json('/api/soporte', {
    method: 'POST',
    body: { nombre: 'Ana', correo: 'ana-revision@etapa8.hn', asunto: 'pedido', mensaje: 'Consulta de la revisión.' },
  });
  assert.equal(soporte.status, 201);

  const pedidoId = pedido.data.id;
  const soporteId = soporte.data.id;
  const mensajeId = mensaje.data.id;

  await new Promise((resolve) => server.close(resolve));
  db.close();

  const hijo = spawnSync(process.execPath, ['-e', `
    process.env.DATA_DIR = ${JSON.stringify(dir)};
    process.env.UPLOADS_DIR = ${JSON.stringify(path.join(dir, 'uploads'))};
    const { db } = require('./src/db');
    const pedido = db.prepare('SELECT id, estado FROM ordenes WHERE id = ?').get(${pedidoId});
    const soporte = db.prepare('SELECT id, estado FROM mensajes_soporte WHERE id = ?').get(${soporteId});
    const chat = db.prepare('SELECT id, mensaje FROM mensajes_chat WHERE id = ?').get(${mensajeId});
    const tiendas = db.prepare('SELECT COUNT(*) AS total FROM tiendas').get().total;
    if (!pedido || pedido.estado !== 'pendiente de pago') process.exit(2);
    if (!soporte || soporte.estado !== 'recibido') process.exit(3);
    if (!chat || chat.mensaje !== '¿Sigue disponible?') process.exit(4);
    if (tiendas < 4) process.exit(5);
    db.close();
  `], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });

  assert.equal(hijo.status, 0, hijo.stderr || hijo.stdout);
});
