const crypto = require('crypto');
const { db } = require('./db');
const { texto } = require('./utils');

const COOKIE = 'ey_sesion';
const DIAS = 14;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verificarPassword(password, almacenado) {
  const partes = String(almacenado || '').split('$');
  if (partes.length !== 3 || partes[0] !== 'scrypt') return false;
  const actual = crypto.scryptSync(password, partes[1], 64);
  const esperado = Buffer.from(partes[2], 'hex');
  if (actual.length !== esperado.length) return false;
  return crypto.timingSafeEqual(actual, esperado);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function mapUsuario(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombre: row.nombre,
    correo: row.correo,
    telefono: row.telefono,
    foto: row.foto,
    esAdmin: Boolean(row.es_admin),
    createdAt: row.created_at,
  };
}

function leerCookie(req, nombre) {
  const header = req.headers.cookie || '';
  for (const parte of header.split(';')) {
    const [clave, ...resto] = parte.trim().split('=');
    if (clave === nombre) return decodeURIComponent(resto.join('='));
  }
  return '';
}

function tokenDe(req) {
  const header = texto(req.headers.authorization);
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  return leerCookie(req, COOKIE);
}

function cookieSesion(req, token, maxAge) {
  const seguro = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const partes = [
    `${COOKIE}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${maxAge}`,
    'SameSite=Lax',
  ];
  if (seguro) partes.push('Secure');
  return partes.join('; ');
}

function crearSesion(req, res, usuarioId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare(
    `INSERT INTO sesiones (usuario_id, token_hash, expires_at)
     VALUES (?, ?, datetime('now', ?))`
  ).run(usuarioId, hashToken(token), `+${DIAS} days`);
  res.setHeader('Set-Cookie', cookieSesion(req, token, DIAS * 24 * 60 * 60));
}

function cerrarSesion(req, res) {
  const token = tokenDe(req);
  if (token) db.prepare('DELETE FROM sesiones WHERE token_hash = ?').run(hashToken(token));
  res.setHeader('Set-Cookie', cookieSesion(req, '', 0));
}

function leerSesion(req, _res, next) {
  req.usuario = null;
  const token = tokenDe(req);
  if (!token) return next();
  const fila = db
    .prepare(
      `SELECT u.*
       FROM sesiones s
       JOIN usuarios u ON u.id = s.usuario_id
       WHERE s.token_hash = ? AND datetime(s.expires_at) > datetime('now')`
    )
    .get(hashToken(token));
  req.usuario = mapUsuario(fila);
  next();
}

function exigirSesion(req, res, next) {
  if (!req.usuario) {
    return res.status(401).json({ error: 'Inicia sesión para continuar.' });
  }
  next();
}

function exigirAdmin(req, res, next) {
  if (!req.usuario) {
    return res.status(401).json({ error: 'Inicia sesión para continuar.' });
  }
  if (!req.usuario.esAdmin) {
    return res.status(403).json({ error: 'Esta área es solo para administración.' });
  }
  next();
}

function autorizarTienda(tienda, req) {
  if (!tienda || !tienda.codigo_dueno || tienda.codigo_dueno === 'SEMILLA') return false;
  const codigo = texto(req.body?.codigoDueno);
  const codigoValido = codigo !== '' && codigo === tienda.codigo_dueno;
  if (tienda.usuario_id) {
    return Boolean(req.usuario) && Number(req.usuario.id) === Number(tienda.usuario_id);
  }
  if (req.usuario && codigoValido) {
    db.prepare('UPDATE tiendas SET usuario_id = ? WHERE id = ? AND usuario_id IS NULL').run(req.usuario.id, tienda.id);
    tienda.usuario_id = req.usuario.id;
    return true;
  }
  return codigoValido;
}

module.exports = {
  hashPassword,
  verificarPassword,
  mapUsuario,
  crearSesion,
  cerrarSesion,
  leerSesion,
  exigirSesion,
  exigirAdmin,
  autorizarTienda,
};
