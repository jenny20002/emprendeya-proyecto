const fs = require('fs');
const path = require('path');
const {
  defaultDataDir,
  defaultUploadsDir,
  dataDir,
  uploadsDir,
  dbFileName,
} = require('./paths');

function mismoDirectorio(a, b) {
  return path.resolve(a) === path.resolve(b);
}

function copiarArchivo(origen, destino) {
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.copyFileSync(origen, destino);
}

function copiarBase() {
  if (mismoDirectorio(defaultDataDir, dataDir)) {
    return { base: 'ya-en-uso', origen: defaultDataDir, destino: dataDir };
  }

  const origen = path.join(defaultDataDir, dbFileName);
  const destino = path.join(dataDir, dbFileName);
  if (fs.existsSync(destino)) {
    return { base: 'conservada', origen, destino };
  }
  if (!fs.existsSync(origen)) {
    return { base: 'sin-origen-local', origen, destino };
  }

  fs.mkdirSync(dataDir, { recursive: true });
  for (const sufijo of ['', '-wal', '-shm']) {
    const archivo = origen + sufijo;
    if (fs.existsSync(archivo)) copiarArchivo(archivo, destino + sufijo);
  }
  return { base: 'copiada', origen, destino };
}

function copiarImagenes() {
  if (mismoDirectorio(defaultUploadsDir, uploadsDir)) {
    return { imagenes: 'ya-en-uso', copiadas: 0, origen: defaultUploadsDir, destino: uploadsDir };
  }
  fs.mkdirSync(uploadsDir, { recursive: true });
  if (!fs.existsSync(defaultUploadsDir)) {
    return { imagenes: 'sin-origen-local', copiadas: 0, origen: defaultUploadsDir, destino: uploadsDir };
  }

  let copiadas = 0;
  for (const entrada of fs.readdirSync(defaultUploadsDir, { withFileTypes: true })) {
    if (!entrada.isFile()) continue;
    const destino = path.join(uploadsDir, entrada.name);
    if (fs.existsSync(destino)) continue;
    copiarArchivo(path.join(defaultUploadsDir, entrada.name), destino);
    copiadas += 1;
  }
  return { imagenes: 'revisadas', copiadas, origen: defaultUploadsDir, destino: uploadsDir };
}

function prepararAlmacenamiento() {
  const base = copiarBase();
  const imagenes = copiarImagenes();
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });
  return {
    base: base.base,
    origenBase: base.origen,
    destinoBase: base.destino,
    imagenes: imagenes.imagenes,
    imagenesCopiadas: imagenes.copiadas,
    origenImagenes: imagenes.origen,
    destinoImagenes: imagenes.destino,
  };
}

if (require.main === module) {
  const informe = prepararAlmacenamiento();
  console.log(JSON.stringify(informe, null, 2));
}

module.exports = { prepararAlmacenamiento };
