function seedIfEmpty(db) {
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM tiendas').get();
  if (total > 0) return;

  const insertTienda = db.prepare(`
    INSERT INTO tiendas (nombre, descripcion, ubicacion, categoria, telefono)
    VALUES (@nombre, @descripcion, @ubicacion, @categoria, @telefono)
  `);

  const insertProducto = db.prepare(`
    INSERT INTO productos (
      tienda_id, nombre, descripcion, precio, tipo, categoria, imagen,
      calificacion, num_resenas, destacado
    ) VALUES (
      @tienda_id, @nombre, @descripcion, @precio, @tipo, @categoria, @imagen,
      @calificacion, @num_resenas, @destacado
    )
  `);

  const insertMensaje = db.prepare(`
    INSERT INTO mensajes_chat (producto_id, remitente, rol, mensaje)
    VALUES (@producto_id, @remitente, @rol, @mensaje)
  `);

  const cargar = db.transaction(() => {
    const copan = insertTienda.run({
      nombre: 'Café de Altura Copán',
      descripcion:
        'Café de altura cultivado por familias caficultoras en las montañas de Copán y tostado en lotes pequeños.',
      ubicacion: 'Copán Ruinas, Copán',
      categoria: 'Café',
      telefono: '+504 9654-2210',
    }).lastInsertRowid;

    const lenca = insertTienda.run({
      nombre: 'Artesanías Lenca',
      descripcion:
        'Tejidos, barro y piezas hechas a mano por artesanas lencas de Intibucá. Cada pieza sale del taller familiar.',
      ubicacion: 'La Esperanza, Intibucá',
      categoria: 'Artesanías',
      telefono: '+504 3341-7782',
    }).lastInsertRowid;

    const cursos = insertTienda.run({
      nombre: 'Cursos Digitales HN',
      descripcion:
        'Formación práctica para emprendedores hondureños: ventas, redes y herramientas para hacer crecer un negocio local.',
      ubicacion: 'Tegucigalpa, Francisco Morazán',
      categoria: 'Educación',
      telefono: '+504 8890-4412',
    }).lastInsertRowid;

    const reposteria = insertTienda.run({
      nombre: 'Repostería Catracha',
      descripcion:
        'Rosquillas, polvorones y tres leches horneados cada mañana en San Pedro Sula, con recetas de la abuela.',
      ubicacion: 'San Pedro Sula, Cortés',
      categoria: 'Repostería',
      telefono: '+504 9722-1186',
    }).lastInsertRowid;

    const productos = [
      {
        tienda_id: copan,
        nombre: 'Café molido Copán 250 g',
        descripcion:
          'Tueste medio de fincas sobre los 1,200 msnm. Notas a cacao, panela y naranja. Molienda para cafetera de goteo.',
        precio: 185,
        tipo: 'fisico',
        categoria: 'Café',
        imagen:
          'https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=1200&q=80',
        calificacion: 4.8,
        num_resenas: 126,
        destacado: 1,
      },
      {
        tienda_id: copan,
        nombre: 'Café en grano SHG 454 g',
        descripcion:
          'Strictly High Grown, lavado y secado al sol. Ideal para espresso. Empaque con válvula para conservar el aroma en el envío.',
        precio: 340,
        tipo: 'fisico',
        categoria: 'Café',
        imagen:
          'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=1200&q=80',
        calificacion: 4.9,
        num_resenas: 84,
        destacado: 1,
      },
      {
        tienda_id: lenca,
        nombre: 'Bolso tejido Lenca',
        descripcion:
          'Bolso de algodón tejido en telar de cintura, con franjas en rojo y negro típicas de La Esperanza. Forro interior y asa reforzada.',
        precio: 650,
        tipo: 'fisico',
        categoria: 'Artesanías',
        imagen:
          'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=1200&q=80',
        calificacion: 4.7,
        num_resenas: 53,
        destacado: 1,
      },
      {
        tienda_id: lenca,
        nombre: 'Jarrón de barro de La Campa',
        descripcion:
          'Pieza de barro bruñido, modelada a mano y cocida en horno de leña. Altura aproximada de 28 cm. Cada jarrón varía un poco en el veteado.',
        precio: 480,
        tipo: 'fisico',
        categoria: 'Artesanías',
        imagen:
          'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1200&q=80',
        calificacion: 4.6,
        num_resenas: 31,
        destacado: 0,
      },
      {
        tienda_id: cursos,
        nombre: 'Curso: Ventas por WhatsApp para emprendedores',
        descripcion:
          'Ocho módulos en video para armar un catálogo, responder rápido y cerrar pedidos por WhatsApp Business. Acceso de por vida y plantillas descargables.',
        precio: 499,
        tipo: 'digital',
        categoria: 'Educación',
        imagen:
          'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80',
        calificacion: 4.9,
        num_resenas: 210,
        destacado: 1,
      },
      {
        tienda_id: cursos,
        nombre: 'Plantillas Canva para negocios catrachos',
        descripcion:
          'Paquete de 40 plantillas editables para historias, publicaciones y catálogos. Incluye paleta inspirada en los colores de la bandera y tipografías listas para usar.',
        precio: 149,
        tipo: 'digital',
        categoria: 'Diseño',
        imagen:
          'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=1200&q=80',
        calificacion: 4.5,
        num_resenas: 97,
        destacado: 0,
      },
      {
        tienda_id: cursos,
        nombre: 'Curso de Excel para pulperías y pymes',
        descripcion:
          'Control de inventario, cuentas por cobrar y un flujo de caja semanal, explicado con ejemplos de negocios hondureños. Incluye el libro de trabajo.',
        precio: 299,
        tipo: 'digital',
        categoria: 'Educación',
        imagen:
          'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1200&q=80',
        calificacion: 4.7,
        num_resenas: 142,
        destacado: 0,
      },
      {
        tienda_id: reposteria,
        nombre: 'Docena de rosquillas de maíz',
        descripcion:
          'Rosquillas de maíz nuevo, cuajada y mantequilla, horneadas el mismo día del envío. Crujientes por fuera y sueltas por dentro.',
        precio: 90,
        tipo: 'fisico',
        categoria: 'Repostería',
        imagen:
          'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=1200&q=80',
        calificacion: 4.8,
        num_resenas: 64,
        destacado: 0,
      },
      {
        tienda_id: reposteria,
        nombre: 'Tres leches de la abuela (mediano)',
        descripcion:
          'Bizcocho empapado en tres leches, cubierto con merengue suizo. Rinde para 8 porciones. Se entrega refrigerado en San Pedro Sula y alrededores.',
        precio: 420,
        tipo: 'fisico',
        categoria: 'Repostería',
        imagen:
          'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?auto=format&fit=crop&w=1200&q=80',
        calificacion: 4.9,
        num_resenas: 188,
        destacado: 1,
      },
      {
        tienda_id: reposteria,
        nombre: 'Caja de polvorones catrachos',
        descripcion:
          'Doce polvorones de mantequilla con un toque de canela, empacados en caja de cartón kraft. Perfectos para compartir en la oficina o regalar.',
        precio: 160,
        tipo: 'fisico',
        categoria: 'Repostería',
        imagen:
          'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=1200&q=80',
        calificacion: 4.6,
        num_resenas: 45,
        destacado: 0,
      },
    ];

    const ids = productos.map((producto) => insertProducto.run(producto).lastInsertRowid);
    const [cafeMolido, , bolso, , cursoWhatsapp, , , , tresLeches] = ids;

    const mensajes = [
      {
        producto_id: cafeMolido,
        remitente: 'Andrea Flores',
        rol: 'comprador',
        mensaje: '¡Hola! ¿El café molido de 250 g llega bien a Tegucigalpa o se recomienda recogerlo en Copán?',
      },
      {
        producto_id: cafeMolido,
        remitente: 'Café de Altura Copán',
        rol: 'emprendedor',
        mensaje:
          'Hola Andrea, lo enviamos por cargo a la capital en 2 días hábiles. El empaque lleva válvula y bolsa sellada para que no pierda aroma. El envío a Tegucigalpa sale en L. 65.',
      },
      {
        producto_id: cafeMolido,
        remitente: 'Andrea Flores',
        rol: 'comprador',
        mensaje: 'Perfecto, ¿está recién tostado? Quiero regalarlo este fin de semana.',
      },
      {
        producto_id: cafeMolido,
        remitente: 'Café de Altura Copán',
        rol: 'emprendedor',
        mensaje: 'El lote de esta semana se tostó el martes. Si ordenás hoy, te aparto un paquete de ese tueste.',
      },
      {
        producto_id: bolso,
        remitente: 'Luis Méndez',
        rol: 'comprador',
        mensaje: 'Buenas, ¿el bolso tejido cabe un laptop de 14 pulgadas?',
      },
      {
        producto_id: bolso,
        remitente: 'Artesanías Lenca',
        rol: 'emprendedor',
        mensaje:
          'Buenas, Luis. El bolso mide 38 x 32 cm por dentro, así que un laptop de 14 pulgadas entra justo. El tejido es de algodón grueso y la asa está reforzada.',
      },
      {
        producto_id: cursoWhatsapp,
        remitente: 'Karla Padilla',
        rol: 'comprador',
        mensaje: '¿El curso es en video y puedo verlo desde el celular? Tengo una pulpería en Choloma.',
      },
      {
        producto_id: cursoWhatsapp,
        remitente: 'Cursos Digitales HN',
        rol: 'emprendedor',
        mensaje:
          'Sí, Karla. Son videos cortos y el acceso queda ligado a tu correo. Podés verlos en el celular y descargar las plantillas de respuestas para WhatsApp Business.',
      },
      {
        producto_id: tresLeches,
        remitente: 'Sofía Reyes',
        rol: 'comprador',
        mensaje: '¿Pueden entregar el tres leches mañana en la colonia Trejo, en San Pedro Sula?',
      },
      {
        producto_id: tresLeches,
        remitente: 'Repostería Catracha',
        rol: 'emprendedor',
        mensaje:
          'Claro, Sofía. Horneamos en la mañana y entregamos en Trejo entre 3:00 y 5:00 p.m. El pastel viaja en caja refrigerada. El domicilio dentro del anillo es L. 50.',
      },
    ];

    for (const mensaje of mensajes) insertMensaje.run(mensaje);
  });

  cargar();
  console.log('Base de datos vacía: se cargaron tiendas, productos y mensajes de ejemplo.');
}

module.exports = { seedIfEmpty };
