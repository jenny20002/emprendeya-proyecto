const path = require('path');
const Database = require('better-sqlite3');
const { seedIfEmpty } = require('./seed');
const { dataDir, uploadsDir, dbFileName } = require('./paths');
const { prepararAlmacenamiento } = require('./migrateStorage');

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
asegurarColumna('ordenes', 'usuario_id', 'ALTER TABLE ordenes ADD COLUMN usuario_id INTEGER');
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

seedIfEmpty(db);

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

function mapTienda(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    ubicacion: row.ubicacion,
    categoria: row.categoria,
    telefono: row.telefono,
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
    calificacion: row.calificacion,
    numResenas: row.num_resenas,
    destacado: Boolean(row.destacado),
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
    t.ubicacion AS tienda_ubicacion
  FROM productos p
  JOIN tiendas t ON t.id = p.tienda_id
`;

module.exports = {
  db,
  mapTienda,
  mapProducto,
  mapMensaje,
  PRODUCTO_SELECT,
};
