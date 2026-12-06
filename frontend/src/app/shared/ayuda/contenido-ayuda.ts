/**
 * Contenido editorial del Centro de ayuda y de la página de bienvenida.
 * Solo describe funciones que existen hoy en la interfaz. Lo que depende de un LIVE
 * o de TikTok se marca como «experimental». No contiene cifras ni testimonios inventados.
 */
import { SITIO_PUBLICO_CONFIG } from '../config/sitio-publico.config';

export type CategoriaAyuda = 'primeros-pasos' | 'vendedores' | 'compradores' | 'live' | 'pedidos-pagos' | 'cuenta';
export type EstadoFuncion = 'operativa' | 'experimental';
export type Audiencia = 'vendedor' | 'comprador' | 'ambos';

export interface PasoAyuda { titulo: string; detalle: string; ruta?: string; accion?: string }
export interface ArticuloAyuda {
  slug: string;
  titulo: string;
  resumen: string;
  categoria: CategoriaAyuda;
  audiencia: Audiencia;
  estado: EstadoFuncion;
  pasos: PasoAyuda[];
  nota?: string;
  relacionados?: string[];
  palabras: string;
}
export interface PreguntaFrecuente { id: string; pregunta: string; respuesta: string; categoria: CategoriaAyuda; destacada?: boolean }

export const CATEGORIAS_AYUDA: readonly { id: CategoriaAyuda; etiqueta: string }[] = [
  { id: 'primeros-pasos', etiqueta: 'Primeros pasos' },
  { id: 'vendedores', etiqueta: 'Vendedores' },
  { id: 'compradores', etiqueta: 'Compradores' },
  { id: 'pedidos-pagos', etiqueta: 'Pedidos y pagos' },
  { id: 'live', etiqueta: 'Live (experimental)' },
  { id: 'cuenta', etiqueta: 'Cuenta y acceso' },
];

export const ARTICULOS_AYUDA: readonly ArticuloAyuda[] = [
  {
    slug: 'vendedor-primeros-pasos',
    titulo: 'Abre tu tienda y completa tu perfil',
    resumen: 'Crea tu cuenta de vendedor y deja lista la información que verán tus compradores.',
    categoria: 'primeros-pasos', audiencia: 'vendedor', estado: 'operativa',
    pasos: [
      { titulo: 'Crea tu cuenta de vendedor', detalle: 'Escribe tu nombre completo, correo y contraseña, y acepta los Términos y la Política de privacidad.', ruta: '/register-vendedor', accion: 'Crear cuenta de vendedor' },
      { titulo: 'Verifica tu correo', detalle: 'Abre el mensaje que MIO envía a tu correo y confirma tu cuenta antes de iniciar sesión.' },
      { titulo: 'Completa «Perfil público»', detalle: 'Agrega el nombre de tu tienda, una descripción breve, tu WhatsApp, tus redes y cómo entregas (local, punto en común o encomienda).', ruta: '/perfil-vendedor', accion: 'Ir a Perfil público' },
      { titulo: 'Registra tus primeros productos', detalle: 'Con tu perfil listo, sigue con el tutorial de productos.', ruta: '/ayuda/vendedor-productos', accion: 'Ver tutorial de productos' },
    ],
    nota: 'Los datos de contacto que escribas en el perfil se muestran en tu vitrina pública.',
    relacionados: ['vendedor-productos', 'vendedor-compartir-vitrina'],
    palabras: 'crear cuenta registro vendedor tienda perfil correo verificar',
  },
  {
    slug: 'vendedor-productos',
    titulo: 'Registra y administra tus productos',
    resumen: 'Cada pieza tiene código, precio y estado para que sepas qué sigue disponible.',
    categoria: 'vendedores', audiencia: 'vendedor', estado: 'operativa',
    pasos: [
      { titulo: 'Abre «Productos»', detalle: 'Entra desde el menú y pulsa «+ Nuevo producto».', ruta: '/productos', accion: 'Ir a Productos' },
      { titulo: 'Completa los datos', detalle: 'Nombre y precio son obligatorios. Añade código / SKU, categoría, descripción y, si quieres, el enlace de una imagen.' },
      { titulo: 'Guarda el producto', detalle: 'Pulsa «Guardar producto». Aparecerá como Disponible en tu catálogo.' },
      { titulo: 'Gestiona su estado', detalle: 'En «Opciones ⋯» puedes apartar manualmente, ocultar (inactivar), liberar una reserva o activar de nuevo una pieza.' },
    ],
    nota: 'Usa un código distinto para cada pieza. Es lo que tus compradores escribirán en un Live.',
    relacionados: ['vendedor-compartir-vitrina', 'vendedor-pedidos-cobros'],
    palabras: 'producto catalogo sku codigo precio inventario disponible apartado inactivar',
  },
  {
    slug: 'vendedor-compartir-vitrina',
    titulo: 'Comparte tu vitrina pública',
    resumen: 'Envía un enlace o un código QR para que tus compradores vean tus piezas.',
    categoria: 'vendedores', audiencia: 'vendedor', estado: 'operativa',
    pasos: [
      { titulo: 'Abre «Perfil público»', detalle: 'Revisa la vista previa de tu vitrina.', ruta: '/perfil-vendedor', accion: 'Ir a Perfil público' },
      { titulo: 'Copia el enlace', detalle: 'Pulsa «Copiar enlace» y compártelo por WhatsApp, Instagram o donde vendas.' },
      { titulo: 'Usa el código QR', detalle: 'Desde tu vitrina pública, «Compartir QR» muestra un código listo para imprimir o mostrar.' },
      { titulo: 'Atiende solicitudes', detalle: 'Cuando un comprador solicite una pieza, la verás en «Pedidos y apartados».', ruta: '/pedidos', accion: 'Ir a Pedidos y apartados' },
    ],
    nota: 'Si el vendedor lo permite, la vitrina puede mostrar también piezas Apartadas o Vendidas con su estado.',
    relacionados: ['vendedor-pedidos-cobros'],
    palabras: 'vitrina enlace qr compartir whatsapp instagram catalogo publico',
  },
  {
    slug: 'vendedor-pedidos-cobros',
    titulo: 'Gestiona apartados, cobros y entregas',
    resumen: 'Un solo lugar para reservas, pedidos, pagos recibidos y entregas.',
    categoria: 'pedidos-pagos', audiencia: 'vendedor', estado: 'operativa',
    pasos: [
      { titulo: 'Revisa «Pedidos y apartados»', detalle: 'Los apartados activos aparecen arriba, con el monto pendiente de cobro. Filtra por estado, comprador u origen.', ruta: '/pedidos', accion: 'Ir a Pedidos y apartados' },
      { titulo: 'Confirma o rechaza solicitudes', detalle: 'Una solicitud de la vitrina queda pendiente hasta que la confirmes. Al confirmar, la pieza queda apartada.' },
      { titulo: 'Registra el cobro', detalle: 'MIO no procesa pagos. Cuando el comprador te pague por tu medio habitual, registra el cobro o revisa su comprobante.' },
      { titulo: 'Programa la entrega', detalle: 'Elige local, punto en común o encomienda, y avisa al comprador por WhatsApp. Marca «Entregado» al terminar.' },
      { titulo: 'Venta directa', detalle: 'Para ventas fuera de la vitrina usa «+ Nuevo pedido».' },
    ],
    nota: 'Una reserva convertida en pedido se cuenta una sola vez, no se suma dos veces.',
    relacionados: ['vendedor-productos', 'comprador-mis-compras'],
    palabras: 'pedido apartado reserva cobro pago comprobante entrega whatsapp confirmar rechazar',
  },
  {
    slug: 'vendedor-live-ensayo',
    titulo: 'Prueba la Cabina Live (experimental)',
    resumen: 'Ensaya cómo se registran solicitudes durante una transmisión, sin captura real de TikTok.',
    categoria: 'live', audiencia: 'vendedor', estado: 'experimental',
    pasos: [
      { titulo: 'Programa un Live', detalle: 'En «Eventos Live» pulsa «+ Programar Live» con nombre y fecha.', ruta: '/lives', accion: 'Ir a Eventos Live' },
      { titulo: 'Inicia y abre la Cabina', detalle: 'Pulsa «Iniciar Live» y luego «Abrir Cabina».' },
      { titulo: 'Elige cómo aceptar solicitudes', detalle: 'Manual: tú aceptas cada una. Automática: se aceptan comentarios con «Mío + código» que coincidan con una pieza disponible.' },
      { titulo: 'Finaliza y cobra', detalle: 'Al terminar, entra a «Pedidos y cobros» para gestionar lo reservado.' },
    ],
    nota: 'Función experimental: hoy funciona como ensayo controlado. La captura externa real de TikTok no está habilitada.',
    relacionados: ['vendedor-pedidos-cobros', 'comprador-live'],
    palabras: 'live cabina transmision tiktok mio codigo automatica manual ensayo experimental',
  },
  {
    slug: 'comprador-primeros-pasos',
    titulo: 'Empieza como comprador',
    resumen: 'Crea tu cuenta y encuentra una tienda para solicitar tus piezas.',
    categoria: 'primeros-pasos', audiencia: 'comprador', estado: 'operativa',
    pasos: [
      { titulo: 'Crea tu cuenta de comprador', detalle: 'Necesitas una cuenta para solicitar apartados. Explorar vitrinas no la requiere.', ruta: '/register-cliente', accion: 'Crear cuenta de comprador' },
      { titulo: 'Verifica tu correo', detalle: 'Confirma tu cuenta con el mensaje que recibirás.' },
      { titulo: 'Explora tiendas', detalle: 'Desde «Explorar tiendas» busca por nombre o abre la vitrina que te compartieron.', ruta: '/cliente/inicio', accion: 'Explorar tiendas' },
      { titulo: 'Solicita tu primera pieza', detalle: 'Sigue el tutorial para apartar.', ruta: '/ayuda/comprador-apartar', accion: 'Ver tutorial' },
    ],
    relacionados: ['comprador-apartar', 'comprador-mis-compras'],
    palabras: 'crear cuenta comprador registro explorar tiendas correo',
  },
  {
    slug: 'comprador-apartar',
    titulo: 'Aparta una pieza en la vitrina',
    resumen: 'Entiende los estados Disponible, Apartado y Vendido y solicita lo que te interesa.',
    categoria: 'compradores', audiencia: 'comprador', estado: 'operativa',
    pasos: [
      { titulo: 'Abre la vitrina de la tienda', detalle: 'Usa el enlace o el QR que te compartió la tienda.' },
      { titulo: 'Mira el estado de cada pieza', detalle: 'Disponible: puedes solicitarla. Apartado: otra persona la tiene reservada por ahora. Vendido: ya no está.' },
      { titulo: 'Solicita el apartado', detalle: 'Pulsa «Solicitar apartado» en una pieza Disponible. Si no tienes sesión, te pediremos iniciarla y volverás a la misma pieza.' },
      { titulo: 'Espera la confirmación', detalle: 'La tienda revisa la disponibilidad antes de confirmar. Verás el resultado en «Mis compras».' },
    ],
    nota: '«Guardar en bolsa» es solo una lista tuya: no aparta la pieza.',
    relacionados: ['comprador-mis-compras'],
    palabras: 'apartar solicitar reservar pieza vitrina disponible vendido bolsa',
  },
  {
    slug: 'comprador-mis-compras',
    titulo: 'Confirma, paga y sigue tus compras',
    resumen: 'Todo lo tuyo agrupado por tienda en «Mi bolsa y mis compras».',
    categoria: 'pedidos-pagos', audiencia: 'comprador', estado: 'operativa',
    pasos: [
      { titulo: 'Abre «Consultar mis compras»', detalle: 'Está en la vitrina de la tienda. Tu tienda actual aparece primero.' },
      { titulo: 'Usa las pestañas', detalle: 'Reservas activas, Pendientes de pago, Mi bolsa e Historial.' },
      { titulo: 'Selecciona y confirma', detalle: 'Marca tus reservas, pulsa «Revisar selección» y confirma el total que muestra MIO.' },
      { titulo: 'Paga directamente a la tienda', detalle: 'MIO no procesa pagos. Coordina el pago y la entrega con la tienda y, si te lo piden, sube tu comprobante.' },
      { titulo: 'Cancela si es necesario', detalle: 'Cada reserva se puede cancelar; te pediremos confirmar antes de hacerlo.' },
    ],
    relacionados: ['comprador-apartar'],
    palabras: 'mis compras bolsa reservas pendientes pago comprobante cancelar confirmar total',
  },
  {
    slug: 'comprador-live',
    titulo: 'Comprar durante un Live (experimental)',
    resumen: 'Cómo participar cuando una tienda transmite y qué verificación se usa.',
    categoria: 'live', audiencia: 'comprador', estado: 'experimental',
    pasos: [
      { titulo: 'Entra a la vitrina del Live', detalle: 'Si la tienda está transmitiendo, verás una franja «Live activo» con la pieza en presentación.' },
      { titulo: 'Comenta «Mío + código»', detalle: 'Escribe el código de la pieza en el comentario del Live. La tienda acepta tu solicitud.' },
      { titulo: 'Verifica tu identidad si te lo piden', detalle: 'MIO puede pedirte vincular tu cuenta de TikTok para reconocer tus comentarios. Es opcional y está en prueba.' },
      { titulo: 'Revisa «Mis compras»', detalle: 'Tu reserva aparece ahí para que la confirmes.' },
    ],
    nota: 'Función experimental en ensayo controlado. Nunca compartas contraseñas ni códigos con otras personas.',
    relacionados: ['comprador-mis-compras'],
    palabras: 'live tiktok mio codigo comentar vincular identidad experimental',
  },
  {
    slug: 'cuenta-acceso',
    titulo: 'Acceso, correo y contraseña',
    resumen: 'Qué hacer si no puedes entrar o no te llegó el correo de verificación.',
    categoria: 'cuenta', audiencia: 'ambos', estado: 'operativa',
    pasos: [
      { titulo: 'Inicia sesión', detalle: 'Usa el correo y la contraseña con los que te registraste.', ruta: '/login', accion: 'Iniciar sesión' },
      { titulo: 'Olvidé mi contraseña', detalle: 'Pide un enlace de restablecimiento con tu correo.', ruta: '/recuperar', accion: 'Recuperar acceso' },
      { titulo: 'No llegó el correo', detalle: 'Revisa spam o correo no deseado. Si sigue sin llegar, pulsa «Reenviar enlace» en la pantalla de verificación.' },
    ],
    palabras: 'login iniciar sesion contrasena password recuperar correo verificacion acceso',
  },
];

export const PREGUNTAS_FRECUENTES: readonly PreguntaFrecuente[] = [
  { id: 'que-es', categoria: 'primeros-pasos', destacada: true, pregunta: '¿Qué es MIO?', respuesta: 'Una plataforma para que vendedores de Honduras ordenen su catálogo, apartados, cobros y entregas, y compartan una vitrina pública con sus compradores.' },
  { id: 'costo', categoria: 'primeros-pasos', destacada: true, pregunta: '¿Cuánto cuesta?', respuesta: SITIO_PUBLICO_CONFIG.precioPublicoTexto },
  { id: 'pagos', categoria: 'pedidos-pagos', destacada: true, pregunta: '¿MIO cobra o procesa pagos?', respuesta: 'No. MIO no es una pasarela de pagos, no cobra comisiones por venta ni recibe o custodia dinero de compradores o vendedores.' },
  { id: 'como-pagan', categoria: 'pedidos-pagos', destacada: true, pregunta: '¿Cómo pagan los compradores?', respuesta: 'El comprador paga directamente a la tienda por el medio que acuerden (transferencia o efectivo), puede subir su comprobante en «Mis compras» y la tienda registra el cobro en MIO.' },
  { id: 'duracion', categoria: 'pedidos-pagos', destacada: true, pregunta: '¿Cuánto dura un apartado?', respuesta: SITIO_PUBLICO_CONFIG.plazoApartadoTexto },
  { id: 'tiktok', categoria: 'live', destacada: true, pregunta: '¿Necesito TikTok para usar MIO?', respuesta: 'No. Tu catálogo, vitrina pública, pedidos, cobros y entregas funcionan sin TikTok. La Cabina Live y la vinculación con TikTok son funciones experimentales opcionales.' },
  { id: 'cuenta-comprar', categoria: 'compradores', destacada: true, pregunta: '¿Necesito cuenta para ver una vitrina?', respuesta: 'No. Puedes explorar tiendas y ver vitrinas sin iniciar sesión. Solo necesitas una cuenta de comprador para solicitar apartados y dar seguimiento en «Mis compras».' },
  { id: 'soporte', categoria: 'cuenta', destacada: true, pregunta: '¿Dónde pido ayuda?', respuesta: 'Puedes consultar las guías paso a paso en el Centro de ayuda. Si tu duda es sobre un pedido, pago o envío, escribe directamente a la tienda desde los canales publicados en su vitrina.' },
  { id: 'estados', categoria: 'compradores', pregunta: '¿Qué significan Disponible, Apartado y Vendido?', respuesta: 'Disponible se puede solicitar. Apartado está reservado temporalmente por otra persona y puede liberarse si vence o se cancela. Vendido ya no está disponible.' },
  { id: 'entregas', categoria: 'vendedores', pregunta: '¿Qué tipos de entrega puedo ofrecer?', respuesta: 'Local propio, punto en común y encomienda. Los configuras en «Perfil público» y los programas por pedido.' },
  { id: 'datos', categoria: 'cuenta', pregunta: '¿Cómo se usan mis datos?', respuesta: 'Consulta la Política de privacidad y los Términos y condiciones, disponibles en el pie de página.' },
];

export const quitarAcentos = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function buscarArticulos(consulta: string, categoria: CategoriaAyuda | ''): ArticuloAyuda[] {
  const q = quitarAcentos(consulta);
  return ARTICULOS_AYUDA.filter((a) => {
    if (categoria && a.categoria !== categoria) return false;
    if (!q) return true;
    return q.split(/\s+/).every((t) => quitarAcentos(`${a.titulo} ${a.resumen} ${a.palabras}`).includes(t));
  });
}

export function buscarPreguntas(consulta: string, categoria: CategoriaAyuda | ''): PreguntaFrecuente[] {
  const q = quitarAcentos(consulta);
  return PREGUNTAS_FRECUENTES.filter((p) => {
    if (categoria && p.categoria !== categoria) return false;
    if (!q) return true;
    return q.split(/\s+/).every((t) => quitarAcentos(`${p.pregunta} ${p.respuesta}`).includes(t));
  });
}
