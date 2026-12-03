# Informe final de EmprendeYa

Fecha de esta revisión: 3 de diciembre de 2026.

Sitio publicado: https://emprendeya-proyecto.onrender.com

Repositorio: https://github.com/jenny20002/emprendeya-proyecto

Este informe solo marca como terminado lo que se ejecutó en esta revisión o en las pruebas automáticas que siguen en el repositorio. Lo que no se probó queda como pendiente.

## Funcionalidades implementadas

- Sitio web con nueve secciones: Inicio, Marketplace, Crear tienda, Afiliados, Planes y precios, Tiendas locales, Nosotros y equipo, Hoja de ruta, Contacto y soporte. Además hay cuenta, mensajes, pedidos y un panel de administración.
- Catálogo de productos físicos y digitales, con una fotografía por producto y precios en lempiras.
- Cuentas con contraseña cifrada y sesión por cookie.
- Carrito. El pedido se guarda como pendiente de pago. No hay pasarela, así que el estado no pasa a pagado.
- Programa de afiliados: registro, un enlace por usuario y producto, visita, atribución de la primera recomendación y comisiones del 8% para la plataforma y del 2% para el afiliado. La comisión queda pendiente y solo se confirma si el pedido está pagado. Hoy no hay comisiones confirmadas.
- Reseñas solo de quien compró y cuyo pedido está en un estado de compra confirmada. El promedio visible sale de esas reseñas. Las cifras de la semilla se muestran como referencia anterior.
- Plan gratuito, que sí se activa. Planes Premium de L. 299 y L. 599, que quedan pendientes de pago. Una demostración se guarda con esa etiqueta y no otorga beneficios.
- Campañas de inicio o marketplace. Sin pago quedan pendientes y no salen en “Campañas activas”.
- Formulario de contacto que confirma el mensaje solo después de guardarlo.
- Chat entre comprador y tienda. Otra cuenta no puede leer la conversación.
- Subida de imágenes solo con sesión. La foto de producto y el logotipo de la tienda se guardan en disco.
- Panel de administración para cuentas marcadas como administradoras. No hay una contraseña de administrador escrita en el código.

## Funcionalidades pendientes

- Pasarela de pago. Sin ella, los planes de pago, las campañas y las comisiones confirmadas no se activan.
- Favoritos. No hay pantalla ni botón de favoritos. No se inventó uno decorativo.
- Varias imágenes por producto. La tabla `productos` guarda una sola columna `imagen`. Agregar una galería exigiría una tabla nueva. Las fotografías existentes no se borraron.
- Aplicación Android. En el repositorio no hay proyecto `android` ni `3-android`. No se desarrolló ni se probó una app independiente. El trabajo previo a empezar sería: crear un proyecto Android, decidir cómo conservar la sesión (la API usa cookie `ey_sesion`, no un token), y construir pantallas contra la API ya publicada. Hasta que eso exista y se pruebe, no hay aplicación móvil.
- Administración en el sitio publicado. Hace falta definir `EMPRENDEYA_ADMIN_CORREOS` en Render, o ejecutar `npm run admin -- correo@dominio` contra la base de ese servidor.
- Disco persistente de Render. `render.yaml` lo declara, pero Render solo lo activa en un servicio de pago y hay que montarlo en el panel. Mientras el disco sea efímero, un redespliegue puede perder pedidos, mensajes y fotos creados solo en esa instancia.

## Pruebas realizadas

| Prueba | Resultado |
| --- | --- |
| `npm test` en `1-backend` (etapa 6, 7 y 8, 6 pruebas) | Aprobada |
| Chat: otra cuenta recibe 404 y no ve la conversación en su lista | Aprobada |
| Subida de imagen sin sesión | Aprobada: responde 401 |
| Pedido, mensaje de soporte y mensaje de chat se leen de nuevo después de cerrar el proceso y volver a abrir la misma base | Aprobada |
| `npm run lint` en `2-web` | Termina sin errores. Quedan avisos previos de React en efectos y en contextos. |
| `vite build` de producción hacia `1-backend/public` | Aprobada. Bundle `index-DcBIGCNa.js` y `index-B6Vv8Uh_.css`. |
| Nueve secciones en teléfono (390 px), tableta (768 px) y computadora (1280 px) | Aprobada: el documento no desborda en horizontal y las imágenes cargan. |
| Menú de teléfono con las nueve secciones y las vistas de cuenta, mensajes y pedidos | Aprobada |
| Chat en teléfono | Aprobada: la ventana ocupa el alto y el ancho de la pantalla (390×844) y el campo de texto cabe. Sin sesión pide iniciar sesión y no deja enviar. |
| Carrito en teléfono | Aprobada: agregar un producto abre el panel, muestra el ítem y pide iniciar sesión para comprar. El panel cabe en 390 px. |
| Contacto vacío | Aprobada: el servidor responde “Escribe nombre, un correo válido, el asunto y el mensaje.” |
| Favoritos | No aplica: no está implementado. |
| Aplicación Android | No aplica: no existe el proyecto. |
| Panel de administración en el sitio público | No probado en producción: ninguna cuenta de ese servidor quedó marcada como administradora desde este repositorio. |
| Persistencia del disco de Render tras un redespliegue | No aprobada. La prueba de reinicio se hizo en una base temporal local. El disco de producción sigue pendiente de montaje. |

## Configuración de despliegue

Render sirve el servicio `emprendeya-proyecto` desde `1-backend`.

- Comando de construcción: `npm install`
- Comando de arranque: `npm start`
- La web de producción es el resultado de Vite copiado en `1-backend/public`.
- La API vive en el mismo origen, bajo `/api`.
- `render.yaml` pide Node 20, `DATA_DIR=/var/data`, `UPLOADS_DIR=/var/data/uploads` y un disco de 1 GB en `/var/data`.

## Base de datos

SQLite, archivo `emprendeya.sqlite`, mediante `better-sqlite3`.

Sin variables, queda en `1-backend/data`. Esos archivos no se suben a git. Si el destino de `DATA_DIR` todavía no tiene base, el arranque copia la local y no borra el original. Si el destino ya tiene base, no la pisa. La semilla solo corre cuando no hay tiendas.

## Almacenamiento de archivos

Las fotos subidas quedan en `UPLOADS_DIR` (por defecto `1-backend/uploads`) y se sirven en `/uploads`. Se aceptan jpg, png, webp y gif, hasta 5 MB, y solo con sesión. El producto sigue usando una sola ruta de imagen.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto. Si no existe, 3000. En Render lo asigna la plataforma. |
| `DATA_DIR` | Carpeta de `emprendeya.sqlite`. |
| `UPLOADS_DIR` | Carpeta de fotos. |
| `EMPRENDEYA_ADMIN_CORREOS` | Correos, separados por coma, de cuentas ya existentes que deben ser administración. No crea usuarios ni guarda contraseñas. |

El ejemplo está en `1-backend/.env.example`. El archivo `.env` no se sube.

## Instrucciones para ejecutar el proyecto

```bash
cd 1-backend
npm install
npm test
npm start
```

En otra terminal, para trabajar el frontend:

```bash
cd 2-web
npm install
npm run dev
```

Para publicar el frontend junto con la API:

```bash
cd 2-web
npx vite build --outDir ../1-backend/public --emptyOutDir
```

Luego `npm start` dentro de `1-backend` sirve el sitio y la API en el mismo puerto.

Para marcar un administrador local, con la cuenta ya creada:

```bash
cd 1-backend
npm run admin -- correo@dominio
```

## Observaciones sobre la rúbrica

- Publicación y funcionamiento: el sitio responde en https://emprendeya-proyecto.onrender.com. El bundle de esta revisión queda en git para que Render lo publique.
- Cinco secciones principales: Inicio, Marketplace, Crear tienda, Afiliados y Planes y precios.
- Cuatro o más secciones adicionales: Tiendas locales, Nosotros y equipo, Hoja de ruta y Contacto y soporte. También existen cuenta, mensajes, pedidos y administración.
- Gráficos e imágenes: hay fotografía de portada, fotos de productos y logotipo de tienda cuando se sube. No se eliminaron fotos. No hay galería de varias imágenes por producto.
- Carrito y proceso colaborativo de ventas: el carrito crea un pedido real. El afiliado atribuye la venta y deja la comisión pendiente. No hay cobro real.
- Look and feel: se conservó el azul principal, el naranja de las acciones, el fondo claro, las tarjetas blancas, los bordes redondeados y las tipografías Fraunces y Manrope.
- Adaptación a móviles: se revisó en 390, 768 y 1280 px. El chat y el carrito ocupan la pantalla del teléfono. El menú se abre con el botón de hamburguesa.
- Aplicación móvil nativa: no forma parte de la entrega. Solo existe la web adaptable.

## Configuración externa que todavía requiere intervención

1. En el panel de Render, montar el disco persistente en `/var/data` y definir `DATA_DIR` y `UPLOADS_DIR`, si el plan del servicio lo permite. Si no se monta, los datos de producción pueden perderse al redesplegar.
2. Definir `EMPRENDEYA_ADMIN_CORREOS` con el correo de una cuenta ya registrada, si se quiere entrar al panel de administración en el sitio publicado.
3. Contratar una pasarela de pago antes de activar planes, campañas o comisiones confirmadas.
