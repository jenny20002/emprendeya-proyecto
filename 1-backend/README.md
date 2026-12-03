# EmprendeYa API

API REST del marketplace hondureño **EmprendeYa**. Sirve a la web (`2-web`) y a la app Android (`3-android`). Los precios están en lempiras (HNL).

Al arrancar por primera vez, si no hay tiendas, la base SQLite se llena sola con emprendedores, productos físicos y digitales, y mensajes de chat de ejemplo.

## Requisitos

- Node.js 18 o superior

## Arranque

```bash
cd 1-backend
npm install
npm start
```

El servidor escucha en el puerto **3000** y en todas las interfaces (`0.0.0.0`), con CORS abierto, para que un emulador Android y el front web puedan consumirla.

- Local: `http://localhost:3000`
- Emulador Android (AVD): `http://10.0.2.2:3000`
- Otro puerto: `PORT=3001 npm start`

Sin variables de entorno, la base queda en `1-backend/data/emprendeya.sqlite` y las fotos subidas en `1-backend/uploads/`. Esos directorios están en `.gitignore`. En el disco efímero de Render se pierden al reiniciar o volver a desplegar.

## Persistencia

La API sigue usando SQLite. Si `DATA_DIR` apunta a otro directorio y ahí todavía no hay `emprendeya.sqlite`, al arrancar (o con `npm run migrar`) se copian la base, el WAL y el SHM desde `1-backend/data`. La copia conserva identificadores, relaciones y filas. El archivo original no se borra. Si el destino ya tiene base, no se pisa.

`UPLOADS_DIR` funciona igual con las fotos: se copian las que falten en el destino y se conservan las de `1-backend/uploads`.

| Variable | Uso | Valor en Render |
| --- | --- | --- |
| `PORT` | Puerto del servidor. Si no existe, usa 3000. | Lo asigna Render. |
| `DATA_DIR` | Carpeta de `emprendeya.sqlite`. | `/var/data` |
| `UPLOADS_DIR` | Carpeta servida en `/uploads`. | `/var/data/uploads` |

El ejemplo está en `1-backend/.env.example`. El archivo `.env` no se sube al repositorio.

`render.yaml`, en la raíz del repo, declara el servicio `emprendeya-proyecto`, esas dos variables y un disco de 1 GB montado en `/var/data`. Render solo admite ese disco en un servicio de pago, y el archivo no lo activa solo: hay que sincronizar el Blueprint en el panel (o montar el disco a mano en Disks, con la misma ruta y las mismas variables). Esta copia del repositorio no tiene acceso al panel ni una clave de Render, así que el disco del servicio que ya está en línea sigue pendiente de ese paso.

Lo que hoy responde `https://emprendeya-proyecto.onrender.com` vive en el disco efímero de esa instancia. Desde aquí no se puede copiar. En la auditoría solo estaba el catálogo de ejemplo; si la base del disco nuevo arranca vacía, la semilla vuelve a crear esas cuatro tiendas y diez productos. Las filas creadas después en el disco efímero, y que no estén en `1-backend/data`, no entran en esa copia.

## Chat

Los mensajes que ya estaban en `mensajes_chat` se conservan y siguen sin usuario: nadie les inventa una cuenta. `GET /api/chat/:productoId` devuelve solo esos mensajes antiguos.

Una conversación nueva une la cuenta del comprador con la tienda y, si nace desde un producto, también con ese producto. Se abre con `POST /api/chat/conversaciones`. Comprador y emprendedor escriben en `POST /api/chat/conversaciones/:id/mensajes`. El rol sale de la cuenta, no de lo que envíe el navegador. `GET /api/chat/conversaciones` lista solo las conversaciones de quien inició sesión. Otra cuenta recibe 404.

Si la tienda todavía no tiene dueño vinculado, el comprador puede escribir y el mensaje queda guardado. Nadie responde como emprendedor hasta que esa tienda esté unida a una cuenta real.

## Cuentas

`POST /api/usuarios` crea la cuenta con nombre, correo, teléfono opcional y contraseña. La contraseña se guarda con `scrypt` y un salt aleatorio; la respuesta no incluye el hash. `POST /api/sesion` inicia sesión, `DELETE /api/sesion` la cierra y `GET /api/sesion` devuelve el perfil o `usuario: null`. La sesión es una cookie `ey_sesion` HttpOnly, de 14 días. En HTTPS lleva la marca Secure.

`PUT /api/usuarios/yo` actualiza nombre, correo, teléfono y fotografía. La misma cuenta puede comprar y administrar tiendas: no hay un rol que la limite a una sola cosa.

Crear una tienda, editar una tienda ya vinculada, subir una imagen y escribir en el chat como emprendedor exigen sesión. El marketplace, el directorio, el chat de lectura y la compra siguen abiertos para quien no tiene cuenta. Una tienda de ejemplo (`SEMILLA`) no se vincula. Una tienda anterior se une a la cuenta solo con `POST /api/tiendas/:id/vincular` y el código de acceso que se entregó al crearla. Si ya pertenece a otra cuenta, la operación se rechaza.

## Planes, campañas y administración

Los tres planes viven en `planes`: gratuito (L. 0), Premium de L. 299 y Premium de L. 599, cada uno con sus beneficios. `POST /api/planes` con la sesión guarda la suscripción y una fila en el historial. El plan gratuito queda `activa`. Un plan de pago queda `pendiente_pago` y no enciende beneficios. Con `demostracion: true` la fila queda marcada como demostración y tampoco se cobra ni se activa. No hay una ruta para marcarla pagada.

`POST /api/promociones` guarda producto, emprendedor, tipo (`inicio` o `marketplace`), inicio, fin y estado. Sin pago queda `pendiente_pago`. `GET /api/promociones/activas` solo devuelve campañas `activa` dentro de esas fechas. El catálogo de ejemplo no entra ahí. La administración puede cancelar o finalizar una solicitud, no activarla.

`POST /api/soporte` guarda nombre, correo, asunto, mensaje, fecha y estado `recibido`. La página confirma el envío cuando esa respuesta llega.

`/api/admin/*` exige una cuenta con `es_admin`. No hay una contraseña de administrador en el código. Para dar el permiso a una cuenta que ya existe: `EMPRENDEYA_ADMIN_CORREOS=correo@dominio` al arrancar, o `npm run admin -- correo@dominio` contra la base. Otra cuenta recibe 403.

La tienda guarda logotipo e información comercial junto con nombre, descripción, ubicación, categoría y teléfono. El logotipo subido queda en `UPLOADS_DIR`.

## Comisiones

| Concepto | Porcentaje |
| --- | --- |
| Afiliado | 2% del producto referido |
| Plataforma | 8% del total de la orden |

El neto del emprendedor es el total menos ambas comisiones. Si la orden no llega por un enlace de afiliado, la comisión de afiliado es 0 y solo se descuenta el 8% de plataforma. Si el código es válido, el 2% se calcula solo sobre las líneas del producto referido.

## Endpoints

### `GET /api/productos`

Lista productos. Filtros opcionales: `categoria` y `tipo` (`fisico` o `digital`; también acepta `físico`).

```bash
curl "http://localhost:3000/api/productos?tipo=digital"
curl "http://localhost:3000/api/productos?categoria=Caf%C3%A9"
```

### `POST /api/productos`

Publica un producto en una tienda existente.

```bash
curl -X POST http://localhost:3000/api/productos \
  -H "Content-Type: application/json" \
  -d "{\"tiendaId\":1,\"nombre\":\"Miel de abeja 350 ml\",\"descripcion\":\"Miel de flor de café, envasada en Copán.\",\"precio\":220,\"tipo\":\"fisico\",\"categoria\":\"Café\",\"imagen\":\"https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=1200&q=80\",\"destacado\":true}"
```

### `GET /api/tiendas`

Lista las tiendas de emprendedores y cuántos productos tiene cada una.

```bash
curl http://localhost:3000/api/tiendas
```

### `POST /api/tiendas`

Crea una tienda gratuita.

```bash
curl -X POST http://localhost:3000/api/tiendas \
  -H "Content-Type: application/json" \
  -d "{\"nombre\":\"Miel del Lago\",\"descripcion\":\"Miel de productores de Yojoa.\",\"ubicacion\":\"Peña Blanca, Cortés\",\"categoria\":\"Alimentos\",\"telefono\":\"+504 9988-1200\"}"
```

### `POST /api/afiliados/generar`

Requiere sesión. `POST /api/afiliados/registro` inscribe la cuenta. Cualquier usuario registrado puede participar: queda con identificador, nombre, enlaces, productos recomendados, ventas atribuidas y comisiones. `POST /api/afiliados/generar` crea un enlace único del producto para esa cuenta, o devuelve el que ya tenía, y también inscribe si todavía no lo estaba. `GET /api/afiliados/yo` es el panel con visitas, ventas y comisiones pendientes o confirmadas. No inventa cifras.

El 2% del afiliado se calcula sobre el producto referido y el 8% de la plataforma sobre el total del pedido. Cada comisión se guarda ligada al pedido con estado `pendiente`. Pasa a `confirmada` solo cuando el pedido está `pagado`. Un pedido cancelado pierde esas filas. La misma cuenta no se atribuye su propio enlace, y un código no atribuye la venta si el producto recomendado no va en el pedido. Un segundo enlace del mismo afiliado y producto no se crea.

`GET /r/:codigo` cuenta la visita y, en el navegador, abre ese producto en el marketplace con `?ref=` y `producto`. La referencia se conserva durante la compra y un enlace posterior no reemplaza la primera. Una petición de API recibe el producto en JSON.

### `POST /api/productos/:id/resenas`

El comprador califica de 1 a 5 y escribe un comentario si el producto está en un pedido suyo confirmado o pagado. Un visitante sin sesión no puede publicar. No se puede repetir la reseña de la misma compra y producto, ni modificar la valoración de otra persona. El promedio y la cantidad se recalculan solo con esas reseñas. Las cifras históricas del catálogo de ejemplo se conservan aparte y no se muestran como opiniones verificadas.

```bash
curl -X POST http://localhost:3000/api/afiliados/generar \
  -H "Content-Type: application/json" \
  -d "{\"idProducto\":1,\"nombreAfiliado\":\"María López\"}"
```

Respuesta (ejemplo):

```json
{
  "codigo": "EYA1B2C3D4",
  "enlace": "http://localhost:3000/r/EYA1B2C3D4",
  "nombreAfiliado": "María López",
  "producto": { "id": 1, "nombre": "Café molido Copán 250 g", "precio": 185, "moneda": "HNL", "tipo": "fisico" },
  "comisiones": {
    "afiliadoPorcentaje": 2,
    "plataformaPorcentaje": 8,
    "afiliadoMonto": 3.7,
    "plataformaMonto": 14.8,
    "totalComisiones": 18.5,
    "netoEmprendedor": 166.5
  }
}
```

`GET /r/:codigo` resuelve ese enlace y devuelve el producto con las comisiones vigentes.

### `GET /api/chat/:productoId`

Mensajes del chat directo de un producto, entre comprador y emprendedor.

```bash
curl http://localhost:3000/api/chat/1
```

### `POST /api/chat`

Envía un mensaje. `rol` es `comprador` o `emprendedor`.

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d "{\"productoId\":1,\"remitente\":\"Andrea Flores\",\"rol\":\"comprador\",\"mensaje\":\"¿Aceptan transferencia a Banco Atlántida?\"}"
```

### `POST /api/ordenes`

Registra la compra del carrito. Hace falta una sesión: el comprador queda identificado con su cuenta. Cada línea guarda el nombre, la descripción, el tipo, la cantidad y el precio del momento. El estado inicial es `pendiente de pago`. No existe una pasarela configurada, así que la API rechaza marcarlo como `pagado`.

`GET /api/ordenes/mias` devuelve el historial de quien compró. `GET /api/ordenes/recibidas` devuelve los pedidos que incluyen productos de una tienda vinculada a la sesión. `PATCH /api/ordenes/:id/estado` permite al comprador cancelar antes del envío y al dueño de todas las tiendas del pedido usar `confirmado`, `preparando`, `enviado`, `entregado` o `cancelado`.

Los productos digitales quedan con una entrega preparada. `GET /api/ordenes/:id/items/:itemId/entrega` solo responde al comprador de ese pedido, y el contenido sigue bloqueado mientras no haya una confirmación real del pago.

## Datos iniciales

Cuatro tiendas: Café de Altura Copán, Artesanías Lenca, Cursos Digitales HN y Repostería Catracha. Diez productos (café, tejidos, barro, cursos, plantillas y repostería) con fotos de Unsplash, precio en lempiras, calificación, número de reseñas y marca de destacado. Hay conversaciones de ejemplo en el café molido, el bolso tejido, el curso de WhatsApp y el tres leches.
