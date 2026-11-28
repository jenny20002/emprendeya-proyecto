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

La base queda en `1-backend/data/emprendeya.sqlite`.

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

Recibe `idProducto` y `nombreAfiliado`. Devuelve un código y un enlace único, más la comisión del 2% y el 8% de plataforma sobre el precio actual.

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

Procesa la compra del carrito. `codigoAfiliado` es opcional; si viene, la orden queda marcada como referida.

```bash
curl -X POST http://localhost:3000/api/ordenes \
  -H "Content-Type: application/json" \
  -d "{\"comprador\":\"Carlos Mejía\",\"codigoAfiliado\":\"EYA1B2C3D4\",\"items\":[{\"productoId\":1,\"cantidad\":2},{\"productoId\":8,\"cantidad\":1}]}"
```

## Datos iniciales

Cuatro tiendas: Café de Altura Copán, Artesanías Lenca, Cursos Digitales HN y Repostería Catracha. Diez productos (café, tejidos, barro, cursos, plantillas y repostería) con fotos de Unsplash, precio en lempiras, calificación, número de reseñas y marca de destacado. Hay conversaciones de ejemplo en el café molido, el bolso tejido, el curso de WhatsApp y el tres leches.
