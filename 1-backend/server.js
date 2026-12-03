const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const tiendas = require('./src/routes/tiendas');
const productos = require('./src/routes/productos');
const chat = require('./src/routes/chat');
const ordenes = require('./src/routes/ordenes');
const imagenes = require('./src/routes/imagenes');
const { router: afiliados, resolverEnlace } = require('./src/routes/afiliados');
const cuenta = require('./src/routes/cuenta');
const planes = require('./src/routes/planes');
const promociones = require('./src/routes/promociones');
const soporte = require('./src/routes/soporte');
const admin = require('./src/routes/admin');
const { uploadsDir } = require('./src/paths');
const { leerSesion } = require('./src/auth');

require('./src/db');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const publicDir = path.join(__dirname, 'public');
const indexHtml = path.join(publicDir, 'index.html');
const tienePagina = fs.existsSync(indexHtml);

app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(leerSesion);

app.get('/api', (_req, res) => {
  res.json({
    productos: 'GET /api/productos?categoria=&tipo=fisico|digital',
    publicarProducto: 'POST /api/productos',
    tiendas: 'GET /api/tiendas',
    crearTienda: 'POST /api/tiendas',
    afiliados: 'POST /api/afiliados/registro',
    panelAfiliado: 'GET /api/afiliados/yo',
    generarEnlace: 'POST /api/afiliados/generar',
    misEnlaces: 'GET /api/afiliados/mios',
    comisiones: 'GET /api/afiliados/comisiones',
    resenas: 'GET|POST /api/productos/:id/resenas',
    referido: 'GET /r/:codigo',
    chat: 'GET /api/chat/:productoId',
    conversaciones: 'GET /api/chat/conversaciones',
    enviarMensaje: 'POST /api/chat/conversaciones/:id/mensajes',
    ordenes: 'POST /api/ordenes',
    misPedidos: 'GET /api/ordenes/mias',
    pedidosRecibidos: 'GET /api/ordenes/recibidas',
    registro: 'POST /api/usuarios',
    sesion: 'GET|POST|DELETE /api/sesion',
    perfil: 'PUT /api/usuarios/yo',
    misTiendas: 'GET /api/tiendas/mias',
    planes: 'GET /api/planes',
    contratarPlan: 'POST /api/planes',
    miPlan: 'GET /api/planes/mia',
    campanas: 'GET /api/promociones/activas',
    soporte: 'POST /api/soporte',
    admin: 'GET /api/admin/reportes',
  });
});

app.use('/api', cuenta);

app.use('/api/tiendas', tiendas);
app.use('/api/productos', productos);
app.use('/api/afiliados', afiliados);
app.use('/api/chat', chat);
app.use('/api/ordenes', ordenes);
app.use('/api/imagenes', imagenes);
app.use('/api/planes', planes);
app.use('/api/promociones', promociones);
app.use('/api/soporte', soporte);
app.use('/api/admin', admin);
app.get('/r/:codigo', resolverEnlace);
app.use('/uploads', express.static(uploadsDir));

if (tienePagina) {
  app.use(express.static(publicDir));
}

app.use((req, res) => {
  if (req.method === 'GET' && tienePagina && !req.path.startsWith('/api') && !req.path.startsWith('/r/')) {
    return res.sendFile(indexHtml);
  }
  res.status(404).json({ error: 'Ruta no encontrada.' });
});

app.use((err, _req, res, _next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EmprendeYa API escuchando en http://localhost:${PORT}`);
  });
}

module.exports = { app };
