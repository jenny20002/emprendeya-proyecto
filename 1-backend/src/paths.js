const path = require('path');

const backendRoot = path.join(__dirname, '..');
const defaultDataDir = path.join(backendRoot, 'data');
const defaultUploadsDir = path.join(backendRoot, 'uploads');
const dbFileName = 'emprendeya.sqlite';

function directorioConfigurado(valor, respaldo) {
  if (typeof valor !== 'string' || valor.trim() === '') return respaldo;
  return path.resolve(valor.trim());
}

const dataDir = directorioConfigurado(process.env.DATA_DIR, defaultDataDir);
const uploadsDir = directorioConfigurado(process.env.UPLOADS_DIR, defaultUploadsDir);

module.exports = {
  backendRoot,
  defaultDataDir,
  defaultUploadsDir,
  dataDir,
  uploadsDir,
  dbFileName,
};
