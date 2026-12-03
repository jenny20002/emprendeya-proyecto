const { db } = require('./db');
const { texto } = require('./utils');

const correo = texto(process.argv[2]).toLowerCase();
if (!correo) {
  console.error('Uso: node src/otorgarAdmin.js correo@dominio');
  process.exit(1);
}

const usuario = db.prepare('SELECT id, nombre FROM usuarios WHERE correo = ? COLLATE NOCASE').get(correo);
if (!usuario) {
  console.error('No hay una cuenta con ese correo. Créala en la página y vuelve a ejecutar el comando.');
  process.exit(1);
}

db.prepare('UPDATE usuarios SET es_admin = 1 WHERE id = ?').run(usuario.id);
console.log(`La cuenta ${usuario.nombre} ya puede abrir el panel de administración.`);
db.close();
