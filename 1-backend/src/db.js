const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { seedIfEmpty } = require('./seed');

const dataDir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'emprendeya.sqlite'));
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
`);

const columnasTienda = db.prepare('PRAGMA table_info(tiendas)').all();
if (!columnasTienda.some((columna) => columna.name === 'codigo_dueno')) {
  db.exec('ALTER TABLE tiendas ADD COLUMN codigo_dueno TEXT');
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
