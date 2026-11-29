const crypto = require('crypto');
const fs = require('fs');
const express = require('express');
const multer = require('multer');
const { uploadsDir } = require('../paths');

const router = express.Router();
fs.mkdirSync(uploadsDir, { recursive: true });

const extensiones = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const extension = extensiones[file.mimetype] || '.jpg';
      cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${extension}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (extensiones[file.mimetype]) cb(null, true);
    else cb(new Error('Solo se aceptan imágenes JPG, PNG, WEBP o GIF.'));
  },
});

router.post('/', (req, res) => {
  if (!req.usuario) {
    return res.status(401).json({ error: 'Inicia sesión para subir una imagen.' });
  }
  upload.single('imagen')(req, res, (error) => {
    if (error) {
      const mensaje = error.code === 'LIMIT_FILE_SIZE'
        ? 'La imagen no puede pesar más de 5 MB.'
        : error.message;
      return res.status(400).json({ error: mensaje });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Selecciona una imagen desde tu dispositivo.' });
    }
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  });
});

module.exports = router;
