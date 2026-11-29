# Auditoría técnica de EmprendeYa

Fecha de la revisión: 29 de noviembre de 2026.  
Alcance: lectura del código, de la base local y del servicio publicado. Esta etapa no modificó código, diseño, rutas, tablas ni el archivo de base de datos en uso. El documento conserva esa fotografía: las cuentas, las conversaciones privadas y el directorio de almacenamiento configurable se agregaron después.

El repositorio está en `https://github.com/jenny20002/emprendeya-proyecto`, rama `main`, commit `bacb1ac` (*Permite subir la foto del producto y editar la tienda creada*), alineado con `origin/main`. El árbol de trabajo estaba limpio antes de crear el respaldo y este documento.

## 1. Cómo se revisó

- Lectura de `1-backend` (servidor, rutas, esquema SQLite, semilla) y de `2-web` (pantallas, cliente HTTP, carrito).
- Inventario de carpetas, dependencias, `.gitignore` y commits.
- Consultas de solo lectura al servicio publicado.
- Copia byte a byte de los tres archivos SQLite locales. Esos archivos no se abrieron con un motor SQLite: en esta máquina no están disponibles `node`, `python` ni `sqlite3` en el PATH, y abrir la base con `better-sqlite3` podía crear o hacer checkpoint del archivo. El texto local se recuperó leyendo los bytes del WAL. Ese registro conserva también versiones anteriores de una misma fila, así que los nombres locales de más abajo son contenido encontrado, no un conteo SQL de filas vigentes.

## 2. Estructura actual

| Ruta | Qué es |
| --- | --- |
| `1-backend/` | API Express y, en `public/`, la web ya compilada que el mismo proceso sirve. |
| `1-backend/data/emprendeya.sqlite` (+ `-wal` y `-shm`) | Base local. Está en `.gitignore`. |
| `1-backend/uploads/` | Carpeta de fotos subidas. Existe y está vacía. También está en `.gitignore`. |
| `1-backend/src/seed.js` | Catálogo de ejemplo que se inserta solo si `tiendas` está vacía. |
| `2-web/` | Fuente React + Vite + Tailwind. |
| `android/` | Carpeta vacía, creada el 28 de noviembre de 2026. |
| `respaldos/2026-11-29/` | Copia de esta auditoría. No forma parte de la aplicación. |

No hay `render.yaml`, `Dockerfile`, `Procfile`, `vercel.json` ni archivo `.env` en el repositorio. El README del backend menciona una app `3-android`; esa carpeta no existe. `android/` no contiene código.

`2-web/src/App.css` es el CSS de plantilla de Vite y ninguna pantalla lo importa. `2-web/src/assets/hero.png` tampoco está referenciado. Siguen en el proyecto; esta etapa no los borró.

## 3. Dependencias

Backend (`1-backend/package.json`), Node `>=18` declarado, arranque `node server.js`:

- `express` 4.21.2
- `cors` 2.8.5
- `better-sqlite3` 12.4.1
- `multer` 2.5.0

`1-backend/node_modules` y `2-web/node_modules` están instalados. Esta sesión no pudo ejecutar `node`, así que la API local no se levantó de nuevo. La base local sí demuestra que el servidor corrió el 28 de noviembre de 2026 (archivos SQLite de las 03:19 y WAL hasta las 04:57).

Frontend (`2-web/package.json`):

- `react` y `react-dom` 19.3.1
- `vite` 8.4.0, `@vitejs/plugin-react` 6.3.0
- `tailwindcss` 4.3.5 y `@tailwindcss/vite` 4.3.5
- `lucide-react` 1.83.0
- `oxlint` 1.94.0

No hay pruebas automatizadas ni flujo de integración continua en el repositorio.

## 4. Frontend

Una sola página. La sección activa sale del hash (`#inicio`, `#marketplace`, etc.) en `2-web/src/App.jsx`. No usa React Router.

| Sección | Archivo | Qué hace hoy |
| --- | --- | --- |
| Inicio | `sections/Home.jsx` | Carga `GET /api/productos` y muestra hasta 4 destacados. |
| Marketplace | `sections/Marketplace.jsx` | Lista productos y filtra por físico o digital. |
| Crea tu tienda | `sections/CrearTienda.jsx` | Crea tienda, sube foto o usa una foto de muestra, publica producto y monta el panel de edición. |
| Afiliados | `sections/Afiliados.jsx` | Calculadora local del 2 % y 8 %, y generación real del enlace. |
| Planes y precios | `sections/Planes.jsx` | Texto fijo. No hay alta ni cobro de planes. |
| Tiendas locales | `sections/Tiendas.jsx` | Directorio desde `GET /api/tiendas`. El botón de catálogo abre el marketplace general, no el filtro de esa tienda. |
| Nosotros | `sections/Nosotros.jsx` | Texto del equipo. |
| Hoja de ruta | `sections/HojaRuta.jsx` | Texto del plan de un año. |
| Contacto | `sections/Contacto.jsx` | Preguntas frecuentes y un formulario que solo vive en memoria del navegador. |

Componentes de flujo real: `ProductCard`, `CartDrawer`, `ChatModal`, `AffiliateModal`, `CartContext`, `MiTienda`.

La API del frontend está en `2-web/src/config.js`: en desarrollo, `http://localhost:3000/api`; en un build de producción sin `VITE_API_URL`, usa `/api` del mismo origen. El build guardado en `1-backend/public` es ese caso. Las fotos subidas se resuelven en `format.js`: una ruta `/uploads/...` se pide al origen de la API.

El acceso de dueño de tienda se guarda en `localStorage`, clave `emprendeya-mis-tiendas` (`misTiendas.js`): id, `codigoDueno` y nombre. El carrito, el nombre del comprador y el código de afiliado viven solo en memoria. El código inicial del carrito se lee de `?ref=` en la URL.

## 5. Backend

`1-backend/server.js` escucha en `0.0.0.0` y en `PORT` o 3000. CORS está abierto. El cuerpo JSON inválido responde 400. El resto de errores no controlados responden 500.

| Método y ruta | Función |
| --- | --- |
| `GET /api` | Mapa corto de rutas. No lista imágenes, edición ni recuperación de tienda, aunque esas rutas existen en el código. |
| `GET /api/tiendas` | Tiendas con cantidad de productos. No devuelve `codigo_dueno`. |
| `POST /api/tiendas` | Crea tienda y devuelve un `codigoDueno` nuevo (`TD` + 8 hex). |
| `POST /api/tiendas/reclamar` | Busca por nombre y teléfono. Solo asigna código si `codigo_dueno` está vacío. |
| `PUT /api/tiendas/:id` | Actualiza la tienda si el código coincide y no es `SEMILLA`. |
| `GET /api/productos` | Filtros `categoria`, `tipo` (`fisico`/`digital`) y `tiendaId`. |
| `POST /api/productos` | Publica producto. Exige el código salvo en tiendas `SEMILLA`. |
| `PUT /api/productos/:id` | Edita producto solo con el código de una tienda que no sea `SEMILLA`. |
| `POST /api/imagenes` | Sube JPG, PNG, WEBP o GIF, máximo 5 MB, y responde `/uploads/<archivo>`. |
| `POST /api/afiliados/generar` | Crea código `EY…` y enlace `{origen}/r/{codigo}`. |
| `GET /r/:codigo` | Devuelve JSON del producto y las comisiones. No abre la tienda. |
| `GET /api/chat/:productoId` | Mensajes del producto. |
| `POST /api/chat` | Guarda mensaje con rol `comprador` o `emprendedor`. |
| `POST /api/ordenes` | Registra la orden, ítems y comisiones. El estado queda `pagada`. |
| `GET` de cualquier otra ruta | Si existe `public/index.html`, devuelve la web. `/api` y `/r/` que no coinciden responden 404 JSON. |

Comisiones fijas en `src/utils.js`: afiliado 2 %, plataforma 8 %. En una orden, el 2 % se calcula solo sobre las líneas del producto del enlace. El 8 % se calcula sobre el total. El neto del emprendedor se calcula en la respuesta; no hay una tabla de pagos al emprendedor ni al afiliado.

Al arrancar, `src/db.js` crea las tablas si no existen, agrega `tiendas.codigo_dueno` si falta, corre la semilla si no hay tiendas y marca como `SEMILLA` estas cuatro, si todavía no tienen código: Café de Altura Copán, Artesanías Lenca, Cursos Digitales HN y Repostería Catracha.

## 6. Dónde se guarda cada cosa

No hay tabla de usuarios, cuentas, contraseñas ni correos. Una persona queda representada por el texto que escribe en un formulario.

| Dato | Dónde queda |
| --- | --- |
| Tiendas | Tabla `tiendas`: nombre, descripción, ubicación, categoría, teléfono, `codigo_dueno`, `created_at`. El código de acceso también puede quedar en `localStorage` del navegador donde se creó. |
| Productos | Tabla `productos`: tienda, nombre, descripción, precio, tipo `fisico` o `digital`, categoría, imagen (URL externa o `/uploads/...`), calificación, número de reseñas, destacado. |
| Mensajes | Tabla `mensajes_chat`: producto, remitente (texto libre), rol, mensaje. Cualquier llamada puede usar el rol `emprendedor`. |
| Pedidos | Tabla `ordenes` (comprador en texto, total, comisiones, código de afiliado, `vino_por_afiliado`, estado) y `orden_items` (producto, nombre copiado, cantidad, precio y subtotal). No hay `GET` de órdenes. |
| Afiliados | Tabla `enlaces_afiliados`: código único, producto, nombre del afiliado, enlace, porcentajes y montos calculados al generar el enlace. No hay cuenta de afiliado ni saldo. |
| Fotos propias | Archivos en `1-backend/uploads/`. La base solo guarda la ruta. |
| Contacto | No se guarda. El aviso de “recibimos tu mensaje” cambia el estado de React y se pierde al recargar. |
| Planes Emprendedor y Pro | No se guardan. Son tarjetas estáticas. |

La semilla inserta 4 tiendas, 10 productos y 10 mensajes de ejemplo (4 del café molido, 2 del bolso, 2 del curso de WhatsApp y 2 del tres leches). Esos teléfonos y esas conversaciones salen de `seed.js`; son datos de demostración, no un padrón de clientes.

## 7. Base local y servicio en Render

### Servicio publicado

El repositorio no documenta la URL. Probando el nombre del repo, este origen respondió:

`https://emprendeya-proyecto.onrender.com`

- `GET /api` respondió 200 con el mapa de rutas del `server.js` actual.
- `GET /` respondió 200 y sirve la web. El HTML publicado apunta a `/assets/index-B6cwJUkH.js` y `/assets/index-DdUfT8wN.css`, los mismos archivos del commit `bacb1ac`.
- `GET /api/tiendas`: 4 tiendas, las de la semilla, con 2, 2, 3 y 3 productos.
- `GET /api/productos`: 10 productos, 7 físicos y 3 digitales, los nombres y precios de la semilla.
- `GET /api/chat/1`: 4 mensajes del café molido.
- `GET /api/no-existe`: 404.
- `GET /api/imagenes`: 404. Esa ruta solo acepta `POST`; no se envió ninguna imagen ni ningún otro cuerpo, para no escribir en el servicio.
- `https://emprendeya.onrender.com/api` respondió 404.
- `https://emprendeya-backend.onrender.com/api` no respondió dentro del tiempo de espera.

El primer intento contra `/api`, mientras la instancia despertaba, devolvió 503. Un intento posterior devolvió 200. El plan de Render, el disco persistente y las variables de entorno están en el panel de Render; el repositorio no los declara y esta revisión no entró a ese panel.

La base de Render, en el momento de la consulta, contiene el catálogo semilla. Las filas de prueba que aparecen en la base local no están en esa respuesta.

### Base local

Archivos en `1-backend/data/`, última escritura del WAL el 28 de noviembre de 2026 a las 04:57:

| Archivo | Tamaño | SHA-256 |
| --- | --- | --- |
| `emprendeya.sqlite` | 4 096 bytes | `DA63A52BDF62B3FC863995D79F497584BE3BA97C1DE4C55D1D301AFBAFAB6CFC` |
| `emprendeya.sqlite-wal` | 185 432 bytes | `10BE524EB44420DDBABAE8AFD8F74AB8826814EF180EB1CEA7B04096E37CF6DC` |
| `emprendeya.sqlite-shm` | 32 768 bytes | `63BE382A850ED5A586019AC65759FEBE28BA277724A595C1C389829B79552223` |

El archivo principal tiene el tamaño de una base casi vacía. Los datos vigentes están en el WAL. Hay que conservar los tres juntos.

Además del catálogo semilla, el WAL contiene texto de uso de prueba del 28 de noviembre, incluidas versiones viejas de filas que después se actualizaron. Aparecen, entre otros:

- tiendas de prueba: “Miel de Comayagua”, “Tienda Prueba Foto” y “Tienda Editada” (estas dos últimas pueden ser la misma tienda antes y después de editarla);
- un teléfono de prueba y un `codigo_dueno` con prefijo `TD`;
- productos “Miel de flor 350 ml” y “Foto local” / “Producto con archivo”;
- la imagen `/uploads/1795863439588-97912fac.png`;
- una orden a nombre de Carlos Mejía con estado `pagada` (2026-11-28 09:36:38) y otra marca `pagada` a las 10:06:49;
- un mensaje de “Ana Prueba” (09:42:26);
- un enlace de afiliado de “María López” hacia `http://localhost:3000/r/EY422862BE`.

`1-backend/uploads/` no contiene ese PNG ni ningún otro archivo. La ruta quedó escrita en la base y el archivo ya no está en disco.

## 8. Qué está implementado y responde

En código, y en Render para las lecturas que se consultaron:

- Catálogo de productos y filtro físico/digital.
- Directorio de tiendas.
- Alta de tienda con código de dueño.
- Publicación de producto, con foto de muestra o archivo subido.
- Edición de tienda y de producto cuando el navegador todavía tiene el código.
- Chat de lectura y escritura por producto.
- Generación de enlace de afiliado y cálculo de 2 % y 8 %.
- Carrito y registro de orden, con código de afiliado opcional escrito a mano.
- Web y API en el mismo servicio de Render, con el build del commit `bacb1ac`.

El módulo nativo `better-sqlite3` está compilado en ese servicio: la API leyó la base y respondió el catálogo.

## 9. Incompleto, roto o pendiente de ampliar

1. **Personas.** No hay registro, inicio de sesión ni rol persistente. El nombre del comprador, del afiliado y del chat es un texto. El rol del chat lo elige quien envía el mensaje.
2. **Recuperar una tienda.** `POST /api/tiendas` siempre guarda `codigo_dueno`. `POST /api/tiendas/reclamar` solo funciona si ese campo está vacío, y responde 409 cuando ya hay código. El formulario “Recuperar tienda” no puede devolver el acceso de una tienda creada con la API actual si se borró el `localStorage`. Además, el formulario solo se muestra cuando en ese navegador no hay ninguna tienda guardada.
3. **Enlace de afiliado.** `GET /r/:codigo` devuelve JSON. El carrito solo toma el código si la página se abre con `?ref=`. Abrir el enlace generado no arma el carrito ni precarga el código. En la base local, un enlace de prueba apunta a `localhost`, no al dominio de Render.
4. **Pago.** La orden nace con estado `pagada`. No hay pasarela, ni llaves, ni archivo de credenciales. La propia pregunta frecuente de Contacto dice que la pasarela entra en la hoja de ruta. No hay proveedor configurado que esta revisión pudiera comprobar.
5. **Pedidos.** No hay listado, detalle posterior, cambio de estado, entrega ni reparto del neto al emprendedor.
6. **Reseñas.** La pantalla muestra estrellas, pero no hay forma de dejar una reseña. Los productos nuevos quedan en 0. Las cifras de la semilla vienen escritas en `seed.js`.
7. **Planes.** L. 299 y L. 599 no se contratan. Cualquier alta puede marcar un producto como destacado; el plan de pago no controla ese destaque.
8. **Contacto.** El formulario no llama a la API ni a un correo. El mensaje de éxito afirma que escribirán al correo ingresado.
9. **Fotos subidas.** La ruta de una prueba local apunta a un archivo que ya no está en `uploads/`. En Render el disco persistente no está descrito en el repo: la base SQLite tampoco se publica en git. Un redespliegue puede volver a crear solo la semilla y perder fotos y filas creadas en el servidor.
10. **Tiendas de ejemplo.** Con código `SEMILLA` no se editan, pero `POST /api/productos` sí permite publicar en ellas sin código de dueño.
11. **Subida de imágenes.** `POST /api/imagenes` no pide código de tienda.
12. **App Android.** La carpeta `android/` está vacía y el README apunta a `3-android`, que no existe.
13. **Entorno local de esta máquina.** `node` no está en el PATH, así que desde esta sesión no se pudo arrancar `npm start` ni `npm run dev`. Las dependencias sí están en `node_modules`.
14. **Mapa de `/api`.** La raíz de la API no documenta imágenes, `PUT` ni `/tiendas/reclamar`. Esas rutas sí están en el código del commit que Render está sirviendo.

## 10. Respaldo

Copia tomada el 29 de noviembre de 2026, sin abrir ni escribir la base en uso. Cada copia tiene el mismo SHA-256 que el original.

`respaldos/2026-11-29/`

- `emprendeya.sqlite`
- `emprendeya.sqlite-wal`
- `emprendeya.sqlite-shm`

Para leerla después hace falta un SQLite que entienda WAL, con los tres archivos en el mismo directorio, o un `.backup` hecho con el CLI de SQLite sobre esta copia. No se copió `uploads/` porque no hay archivos. No hay otro archivo del proyecto con cuentas de usuarios: los nombres, teléfonos de prueba, productos, mensajes, órdenes y afiliados locales están dentro de esos tres archivos. El catálogo de demostración también está en `1-backend/src/seed.js`, que ya está en git.

El respaldo está sin seguimiento de git (`?? respaldos/`). La base original sigue ignorada. Confirmar este respaldo en git publicaría los datos de prueba, incluido el código de dueño de la tienda de prueba.

## 11. Qué no se hizo

No se cambió código, estilos, rutas, esquema ni filas. No se creó, editó ni borró nada en Render. No se inventó una pasarela, un correo ni un disco persistente: esas piezas no están en el repositorio y el panel de Render no se consultó.

La siguiente etapa no está empezada. Esta auditoría es el cierre de la revisión.
