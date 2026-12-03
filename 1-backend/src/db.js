const path = require('path');
const Database = require('better-sqlite3');
const { seedIfEmpty } = require('./seed');
const { dataDir, uploadsDir, dbFileName } = require('./paths');
const { prepararAlmacenamiento } = require('./migrateStorage');
const { redondear } = require('./utils');

const almacenamiento = prepararAlmacenamiento();
console.log(
  `Almacenamiento: base ${almacenamiento.base} en ${dataDir}; imágenes ${almacenamiento.imagenes} en ${uploadsDir}`
);

const db = new Database(path.join(dataDir, dbFileName));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS tiendas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    ubicacion TEXT NOT NULL,
    categoria TEXT NOT NULL,
    telefono TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS productos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tienda_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    precio REAL NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('fisico', 'digital')),
    categoria TEXT NOT NULL,
    imagen TEXT NOT NULL,
    calificacion REAL NOT NULL DEFAULT 0,
    num_resenas INTEGER NOT NULL DEFAULT 0,
    destacado INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (tienda_id) REFERENCES tiendas(id)
  );

  CREATE TABLE IF NOT EXISTS mensajes_chat (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    producto_id INTEGER NOT NULL,
    remitente TEXT NOT NULL,
    rol TEXT NOT NULL CHECK (rol IN ('comprador', 'emprendedor')),
    mensaje TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (producto_id) REFERENCES productos(id)
  );

  CREATE TABLE IF NOT EXISTS enlaces_afiliados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT NOT NULL UNIQUE,
    producto_id INTEGER NOT NULL,
    nombre_afiliado TEXT NOT NULL,
    enlace TEXT NOT NULL,
    porcentaje_afiliado REAL NOT NULL,
    porcentaje_plataforma REAL NOT NULL,
    comision_afiliado REAL NOT NULL,
    comision_plataforma REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (producto_id) REFERENCES productos(id)
  );

  CREATE TABLE IF NOT EXISTS ordenes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    comprador TEXT,
    total REAL NOT NULL,
    comision_afiliado REAL NOT NULL DEFAULT 0,
    comision_plataforma REAL NOT NULL DEFAULT 0,
    codigo_afiliado TEXT,
    vino_por_afiliado INTEGER NOT NULL DEFAULT 0,
    estado TEXT NOT NULL DEFAULT 'pagada',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orden_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orden_id INTEGER NOT NULL,
    producto_id INTEGER NOT NULL,
    nombre_producto TEXT NOT NULL,
    cantidad INTEGER NOT NULL,
    precio_unitario REAL NOT NULL,
    subtotal REAL NOT NULL,
    FOREIGN KEY (orden_id) REFERENCES ordenes(id),
    FOREIGN KEY (producto_id) REFERENCES productos(id)
  );

  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    correo TEXT NOT NULL UNIQUE,
    telefono TEXT,
    password_hash TEXT NOT NULL,
    foto TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sesiones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
  );
`);

function asegurarColumna(tabla, columna, sql) {
  const columnas = db.prepare(`PRAGMA table_info(${tabla})`).all();
  if (!columnas.some((item) => item.name === columna)) db.exec(sql);
}

asegurarColumna('tiendas', 'codigo_dueno', 'ALTER TABLE tiendas ADD COLUMN codigo_dueno TEXT');
asegurarColumna('tiendas', 'usuario_id', 'ALTER TABLE tiendas ADD COLUMN usuario_id INTEGER');
asegurarColumna('tiendas', 'logotipo', 'ALTER TABLE tiendas ADD COLUMN logotipo TEXT');
asegurarColumna('tiendas', 'info_comercial', 'ALTER TABLE tiendas ADD COLUMN info_comercial TEXT');
asegurarColumna('usuarios', 'es_admin', 'ALTER TABLE usuarios ADD COLUMN es_admin INTEGER NOT NULL DEFAULT 0');
asegurarColumna('ordenes', 'usuario_id', 'ALTER TABLE ordenes ADD COLUMN usuario_id INTEGER');
asegurarColumna('ordenes', 'enlace_id', 'ALTER TABLE ordenes ADD COLUMN enlace_id INTEGER');
asegurarColumna('enlaces_afiliados', 'usuario_id', 'ALTER TABLE enlaces_afiliados ADD COLUMN usuario_id INTEGER');
asegurarColumna('enlaces_afiliados', 'afiliado_id', 'ALTER TABLE enlaces_afiliados ADD COLUMN afiliado_id INTEGER');
asegurarColumna('productos', 'calificacion_historica', 'ALTER TABLE productos ADD COLUMN calificacion_historica REAL');
asegurarColumna('productos', 'num_resenas_historicas', 'ALTER TABLE productos ADD COLUMN num_resenas_historicas INTEGER NOT NULL DEFAULT 0');
asegurarColumna('orden_items', 'tipo', 'ALTER TABLE orden_items ADD COLUMN tipo TEXT');
asegurarColumna('orden_items', 'tienda_id', 'ALTER TABLE orden_items ADD COLUMN tienda_id INTEGER');
asegurarColumna('orden_items', 'descripcion', 'ALTER TABLE orden_items ADD COLUMN descripcion TEXT');

db.exec(`
  UPDATE orden_items
  SET tipo = (SELECT p.tipo FROM productos p WHERE p.id = orden_items.producto_id)
  WHERE tipo IS NULL
    AND EXISTS (SELECT 1 FROM productos p WHERE p.id = orden_items.producto_id);

  UPDATE orden_items
  SET tienda_id = (SELECT p.tienda_id FROM productos p WHERE p.id = orden_items.producto_id)
  WHERE tienda_id IS NULL
    AND EXISTS (SELECT 1 FROM productos p WHERE p.id = orden_items.producto_id);

  UPDATE ordenes
  SET enlace_id = (
    SELECT e.id FROM enlaces_afiliados e WHERE e.codigo = ordenes.codigo_afiliado
  )
  WHERE enlace_id IS NULL
    AND codigo_afiliado IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM enlaces_afiliados e WHERE e.codigo = ordenes.codigo_afiliado
    );

  CREATE TABLE IF NOT EXISTS visitas_afiliado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    enlace_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (enlace_id) REFERENCES enlaces_afiliados(id)
  );

  CREATE TABLE IF NOT EXISTS afiliados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL UNIQUE,
    nombre TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
  );

  CREATE TABLE IF NOT EXISTS comisiones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orden_id INTEGER NOT NULL,
    enlace_id INTEGER,
    usuario_id INTEGER,
    tipo TEXT NOT NULL CHECK (tipo IN ('plataforma', 'afiliado')),
    porcentaje REAL NOT NULL,
    base REAL NOT NULL,
    monto REAL NOT NULL,
    estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'confirmada')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (orden_id) REFERENCES ordenes(id),
    FOREIGN KEY (enlace_id) REFERENCES enlaces_afiliados(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
  );

  CREATE UNIQUE INDEX IF NOT EXISTS comisiones_orden_tipo ON comisiones(orden_id, tipo);

  CREATE UNIQUE INDEX IF NOT EXISTS enlaces_usuario_producto
    ON enlaces_afiliados(usuario_id, producto_id)
    WHERE usuario_id IS NOT NULL;

  CREATE TABLE IF NOT EXISTS resenas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    producto_id INTEGER NOT NULL,
    usuario_id INTEGER NOT NULL,
    orden_id INTEGER NOT NULL,
    calificacion INTEGER NOT NULL CHECK (calificacion BETWEEN 1 AND 5),
    comentario TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (producto_id) REFERENCES productos(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (orden_id) REFERENCES ordenes(id)
  );

  CREATE UNIQUE INDEX IF NOT EXISTS resenas_compra_producto ON resenas(orden_id, producto_id);

  CREATE TABLE IF NOT EXISTS entregas_digitales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orden_item_id INTEGER NOT NULL UNIQUE,
    token_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (orden_item_id) REFERENCES orden_items(id)
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS conversaciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tienda_id INTEGER NOT NULL,
    producto_id INTEGER,
    comprador_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (tienda_id) REFERENCES tiendas(id),
    FOREIGN KEY (producto_id) REFERENCES productos(id),
    FOREIGN KEY (comprador_id) REFERENCES usuarios(id)
  );

  CREATE UNIQUE INDEX IF NOT EXISTS conversaciones_producto_comprador
    ON conversaciones(producto_id, comprador_id)
    WHERE producto_id IS NOT NULL;

  CREATE UNIQUE INDEX IF NOT EXISTS conversaciones_tienda_comprador
    ON conversaciones(tienda_id, comprador_id)
    WHERE producto_id IS NULL;
`);

const columnasMensaje = db.prepare('PRAGMA table_info(mensajes_chat)').all();
const productoObligatorio = columnasMensaje.find((columna) => columna.name === 'producto_id')?.notnull === 1;
const tieneConversacion = columnasMensaje.some((columna) => columna.name === 'conversacion_id');
const tieneUsuarioMensaje = columnasMensaje.some((columna) => columna.name === 'usuario_id');
if (productoObligatorio || !tieneConversacion || !tieneUsuarioMensaje) {
  const conversacionSql = tieneConversacion ? 'conversacion_id' : 'NULL';
  const usuarioSql = tieneUsuarioMensaje ? 'usuario_id' : 'NULL';
  db.pragma('foreign_keys = OFF');
  db.exec(`
    BEGIN;
    CREATE TABLE mensajes_chat_nueva (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      producto_id INTEGER,
      remitente TEXT NOT NULL,
      rol TEXT NOT NULL CHECK (rol IN ('comprador', 'emprendedor')),
      mensaje TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      conversacion_id INTEGER,
      usuario_id INTEGER,
      FOREIGN KEY (producto_id) REFERENCES productos(id),
      FOREIGN KEY (conversacion_id) REFERENCES conversaciones(id),
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    );
    INSERT INTO mensajes_chat_nueva (
      id, producto_id, remitente, rol, mensaje, created_at, conversacion_id, usuario_id
    )
    SELECT id, producto_id, remitente, rol, mensaje, created_at, ${conversacionSql}, ${usuarioSql}
    FROM mensajes_chat;
    DROP TABLE mensajes_chat;
    ALTER TABLE mensajes_chat_nueva RENAME TO mensajes_chat;
    COMMIT;
  `);
  db.pragma('foreign_keys = ON');
}

asegurarColumna('comisiones', 'estado', "ALTER TABLE comisiones ADD COLUMN estado TEXT NOT NULL DEFAULT 'confirmada'");

seedIfEmpty(db);

db.exec(`
  UPDATE productos
  SET calificacion_historica = calificacion,
      num_resenas_historicas = num_resenas
  WHERE calificacion_historica IS NULL
    AND num_resenas > 0
    AND NOT EXISTS (SELECT 1 FROM resenas r WHERE r.producto_id = productos.id);

  INSERT INTO afiliados (usuario_id, nombre)
  SELECT e.usuario_id, MIN(e.nombre_afiliado)
  FROM enlaces_afiliados e
  WHERE e.usuario_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM afiliados a WHERE a.usuario_id = e.usuario_id)
  GROUP BY e.usuario_id;

  UPDATE enlaces_afiliados
  SET afiliado_id = (
    SELECT a.id FROM afiliados a WHERE a.usuario_id = enlaces_afiliados.usuario_id
  )
  WHERE afiliado_id IS NULL
    AND usuario_id IS NOT NULL;
`);

function recalcularProducto(productoId) {
  const fila = db
    .prepare('SELECT COUNT(*) AS total, AVG(calificacion) AS promedio FROM resenas WHERE producto_id = ?')
    .get(productoId);
  const total = fila.total || 0;
  const promedio = total ? redondear(fila.promedio) : 0;
  db.prepare('UPDATE productos SET calificacion = ?, num_resenas = ? WHERE id = ?').run(promedio, total, productoId);
  return { promedio, numResenas: total };
}

for (const producto of db.prepare('SELECT id FROM productos').all()) {
  recalcularProducto(producto.id);
}

const bloquearSemilla = db.prepare(
  `UPDATE tiendas SET codigo_dueno = 'SEMILLA' WHERE nombre = ? AND codigo_dueno IS NULL`
);
for (const nombre of [
  'Café de Altura Copán',
  'Artesanías Lenca',
  'Cursos Digitales HN',
  'Repostería Catracha',
]) {
  bloquearSemilla.run(nombre);
}

db.exec(`
  CREATE TABLE IF NOT EXISTS planes (
    codigo TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    precio_mensual REAL NOT NULL,
    descripcion TEXT NOT NULL,
    beneficios TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS suscripciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    plan_codigo TEXT NOT NULL,
    inicio TEXT NOT NULL DEFAULT (datetime('now')),
    vence TEXT,
    estado TEXT NOT NULL CHECK (estado IN ('activa', 'pendiente_pago', 'demostracion', 'cancelada', 'vencida')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (plan_codigo) REFERENCES planes(codigo)
  );

  CREATE TABLE IF NOT EXISTS suscripcion_historial (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    suscripcion_id INTEGER,
    usuario_id INTEGER NOT NULL,
    plan_codigo TEXT NOT NULL,
    estado TEXT NOT NULL,
    nota TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (suscripcion_id) REFERENCES suscripciones(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
  );

  CREATE TABLE IF NOT EXISTS promociones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    producto_id INTEGER NOT NULL,
    usuario_id INTEGER NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('inicio', 'marketplace')),
    inicio TEXT NOT NULL,
    fin TEXT NOT NULL,
    estado TEXT NOT NULL CHECK (estado IN ('pendiente_pago', 'activa', 'finalizada', 'cancelada', 'demostracion')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (producto_id) REFERENCES productos(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
  );

  CREATE TABLE IF NOT EXISTS mensajes_soporte (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    correo TEXT NOT NULL,
    asunto TEXT NOT NULL,
    mensaje TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'recibido' CHECK (estado IN ('recibido', 'en_atencion', 'cerrado')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const catalogoPlanes = [
  {
    codigo: 'gratuito',
    nombre: 'Plan gratuito',
    precio: 0,
    descripcion: 'La vitrina no tiene mensualidad. La plataforma cobra solo cuando vendes.',
    beneficios: [
      'Tienda pública con nombre, logotipo y catálogo',
      'Productos físicos y digitales',
      'Chat con compradores',
      'Enlaces de afiliado',
      'Comisión del 8% por venta',
    ],
  },
  {
    codigo: 'premium-299',
    nombre: 'Plan Premium',
    precio: 299,
    descripcion: 'Mensualidad de L. 299 para quien ya vende seguido y quiere solicitar campañas.',
    beneficios: [
      'Todo el plan gratuito',
      'Solicitar un producto destacado en el inicio',
      'Sello de tienda activa cuando el pago quede confirmado',
      'Resumen mensual de ventas',
      'Soporte prioritario',
    ],
  },
  {
    codigo: 'premium-599',
    nombre: 'Plan Premium',
    precio: 599,
    descripcion: 'Mensualidad de L. 599 para un catálogo con varias campañas y el reporte de afiliados.',
    beneficios: [
      'Todo el plan de L. 299',
      'Solicitar varias promociones a la vez',
      'Panel de afiliados de la tienda',
      'Acompañamiento de catálogo',
      'Reporte de comisiones',
    ],
  },
];

const guardarPlan = db.prepare(`
  INSERT INTO planes (codigo, nombre, precio_mensual, descripcion, beneficios)
  VALUES (@codigo, @nombre, @precio, @descripcion, @beneficios)
  ON CONFLICT(codigo) DO UPDATE SET
    nombre = excluded.nombre,
    precio_mensual = excluded.precio_mensual,
    descripcion = excluded.descripcion,
    beneficios = excluded.beneficios
`);
for (const plan of catalogoPlanes) {
  guardarPlan.run({ ...plan, beneficios: JSON.stringify(plan.beneficios) });
}

const correosAdmin = String(process.env.EMPRENDEYA_ADMIN_CORREOS || '')
  .split(',')
  .map((correo) => correo.trim().toLowerCase())
  .filter(Boolean);
const marcarAdmin = db.prepare('UPDATE usuarios SET es_admin = 1 WHERE correo = ? COLLATE NOCASE');
for (const correo of correosAdmin) marcarAdmin.run(correo);

function mapTienda(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    ubicacion: row.ubicacion,
    categoria: row.categoria,
    telefono: row.telefono,
    logotipo: row.logotipo || null,
    infoComercial: row.info_comercial || null,
    createdAt: row.created_at,
  };
}

function mapProducto(row) {
  if (!row) return null;
  return {
    id: row.id,
    tiendaId: row.tienda_id,
    tienda: row.tienda_nombre
      ? {
          id: row.tienda_id,
          nombre: row.tienda_nombre,
          ubicacion: row.tienda_ubicacion,
        }
      : undefined,
    nombre: row.nombre,
    descripcion: row.descripcion,
    precio: row.precio,
    moneda: 'HNL',
    tipo: row.tipo,
    categoria: row.categoria,
    imagen: row.imagen,
    calificacion: row.num_resenas > 0 ? row.calificacion : 0,
    numResenas: row.num_resenas,
    resenasVerificadas: row.num_resenas,
    calificacionHistorica: row.calificacion_historica ?? null,
    numResenasHistoricas: row.num_resenas_historicas || 0,
    destacado: Boolean(row.destacado),
    campanaActiva: Boolean(row.campana_activa),
    createdAt: row.created_at,
  };
}

function mapMensaje(row) {
  return {
    id: row.id,
    productoId: row.producto_id,
    conversacionId: row.conversacion_id || null,
    usuarioId: row.usuario_id || null,
    remitente: row.remitente,
    rol: row.rol,
    mensaje: row.mensaje,
    createdAt: row.created_at,
  };
}

const PRODUCTO_SELECT = `
  SELECT
    p.*,
    t.nombre AS tienda_nombre,
    t.ubicacion AS tienda_ubicacion,
    (
      SELECT COUNT(*) FROM promociones pr
      WHERE pr.producto_id = p.id
        AND pr.estado = 'activa'
        AND datetime(pr.inicio) <= datetime('now')
        AND datetime(pr.fin) > datetime('now')
    ) AS campana_activa
  FROM productos p
  JOIN tiendas t ON t.id = p.tienda_id
`;

module.exports = {
  db,
  mapTienda,
  mapProducto,
  mapMensaje,
  PRODUCTO_SELECT,
  recalcularProducto,
};
