# EmprendeYa Web

Aplicación del marketplace hondureño. Consume la API de `1-backend`.

```bash
cd 2-web
npm install
npm run dev
```

La dirección de la API está en `src/config.js`. En local usa el puerto 3000 del mismo nombre con el que abriste la web (`localhost` o `127.0.0.1`), para que la cookie de sesión se guarde. El build de producción, sin `VITE_API_URL`, llama a `/api` en el mismo origen. Ese es el build que sirve Render. Si el front se publica aparte, `VITE_API_URL` debe ser la URL del servicio, incluyendo `/api`.

Las fotos que sube el emprendedor salen de `UPLOADS_DIR` en el backend y se piden como `/uploads/...`. Esa carpeta tiene que estar en el disco persistente; la configuración está en `1-backend/README.md` y en `render.yaml`.
