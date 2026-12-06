const mongoose = require("mongoose");
const { randomBytes, createHash } = require("node:crypto");

const productoRepository = require("../repositories/productoRepository");

const ESTADOS_PRODUCTO = ["activo", "inactivo", "apartado"];
const validarCamposInventario = datos => {
  if (['stock', 'cantidad', 'existencias', 'cantidadDisponible', 'cantidadReservada', 'unidadesVendidas',
    'reservaSolicitudId', 'asignacionPedidoId'].some(campo => datos?.[campo] !== undefined)) {
    throw crearError(400, 'Las asignaciones y cantidades de inventario no se editan desde productos');
  }
};

const crearError = (status, mensaje) => {
  const error = new Error(mensaje);
  error.status = status;
  error.mensaje = mensaje;
  return error;
};

const validarIdProducto = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw crearError(400, "ID de producto invalido");
  }
};

const normalizarCodigo = (codigo) => {
  if (codigo === undefined || codigo === "") return undefined;
  if (typeof codigo !== "string") throw crearError(400, "Codigo de producto invalido");
  const valor = codigo.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{0,29}$/.test(valor)) {
    throw crearError(400, "El codigo debe tener entre 1 y 30 letras, numeros, guiones o guiones bajos");
  }
  return valor;
};

const guardarConCodigo = async (operacion) => {
  try {
    return await operacion();
  } catch (error) {
    if (
      error.code === 11000 &&
      (error.keyPattern?.codigo || String(error.message || "").includes("codigo"))
    ) {
      throw crearError(409, "Ya existe un producto con ese codigo en tu tienda");
    }
    throw error;
  }
};

const precioEsValido = (precio) => {
  if (precio === undefined || precio === null || precio === "") {
    return false;
  }

  const precioNumerico = Number(precio);

  return Number.isFinite(precioNumerico) && precioNumerico >= 0;
};

const validarEstadoProducto = (estado) => {
  if (!ESTADOS_PRODUCTO.includes(estado)) {
    throw crearError(400, "Estado de producto invalido");
  }
};

const crearProducto = async (data, vendedorId, operacion) => {
  validarCamposInventario(data);
  const { nombre, descripcion, categoria, foto, precio, estado } = data;
  const nombreLimpio = typeof nombre === "string" ? nombre.trim() : "";

  if (!nombreLimpio) {
    throw crearError(400, "El nombre del producto es obligatorio");
  }

  if (!precioEsValido(precio)) {
    throw crearError(400, "El precio es obligatorio y debe ser mayor o igual a 0");
  }

  if (estado !== undefined) {
    validarEstadoProducto(estado);
  }

  if (operacion !== undefined && !/^[a-f0-9-]{36}$/i.test(operacion)) throw crearError(400, 'Clave de registro invalida');
  const codigoSolicitado = normalizarCodigo(data.codigo);
  const registroHuella = createHash('sha256').update(JSON.stringify({ codigo: codigoSolicitado || '', nombre: nombreLimpio,
    descripcion: descripcion || '', categoria: categoria || '', foto: foto || '', precio: Number(precio), estado: estado || 'activo' })).digest('hex');
  const recuperar = async () => {
    const existente = await productoRepository.buscarRegistro(vendedorId, operacion);
    if (existente && existente.registroHuella !== registroHuella) throw crearError(409, 'El registro anterior tiene otros datos; abre un nuevo articulo');
    return existente;
  };
  if (operacion) {
    const existente = await recuperar();
    if (existente) return existente;
  }
  const codigo = codigoSolicitado || `P-${randomBytes(6).toString("hex").toUpperCase()}`;
  return guardarConCodigo(async () => {
    try { return await productoRepository.crearProducto({
    vendedorId,
    codigo,
    nombre: nombreLimpio,
    descripcion,
    categoria,
    foto,
    precio,
    estado,
    ...(operacion ? { registroOperacion: operacion, registroHuella } : {}),
    }); } catch (error) {
      if (operacion && error.code === 11000) {
        const existente = await recuperar();
        if (existente) return existente;
      }
      throw error;
    }
  });
};

const listarProductos = (vendedorId) => {
  return productoRepository.listarPorVendedor(vendedorId);
};

const normalizarBusqueda = texto => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const patronBusqueda = texto => {
  const grupos = { a: '[aáàâäãå]', e: '[eéèêë]', i: '[iíìîï]', o: '[oóòôöõ]', u: '[uúùûü]', n: '[nñ]', c: '[cç]' };
  return Array.from(normalizarBusqueda(texto))
    .map(letra => (grupos[letra] || letra.replace(/[\^$.*+?()[\]{}|\\]/g, '\\$&')) + '[\u0300-\u036f]*').join('');
};
const buscarDisponibles = async (vendedorId, query = {}) => {
  if ((query.q !== undefined && typeof query.q !== 'string') ||
      (query.categoria !== undefined && typeof query.categoria !== 'string')) throw crearError(400, 'Busqueda invalida');
  const texto = (query.q || '').trim();
  const categoria = (query.categoria || '').trim();
  const pagina = query.pagina === undefined ? 1 : Number(query.pagina);
  if (texto.length > 100 || categoria.length > 1000 || !Number.isSafeInteger(pagina) || pagina < 1 || pagina > 100000) {
    throw crearError(400, 'Busqueda o pagina invalida');
  }
  const patron = patronBusqueda(texto);
  const filas = await productoRepository.buscarDisponibles(vendedorId, {
    patron, exacto: texto ? '^' + patron + '$' : '(?!)', pagina,
    categoriaPatron: categoria ? '^\\s*' + patronBusqueda(categoria) + '\\s*$' : undefined,
  });
  return { articulos: filas.slice(0, 5), hayMas: filas.length > 5, pagina };
};
const listarCategoriasDisponibles = async vendedorId => {
  const filas = await productoRepository.listarCategoriasDisponibles(vendedorId);
  const categorias = new Map();
  for (const fila of filas) {
    const categoria = fila.categoria?.trim();
    if (categoria) categorias.set(normalizarBusqueda(categoria), categoria);
  }
  return { categorias: [...categorias.values()].sort((a, b) => a.localeCompare(b, 'es')) };
};

const obtenerProductoPorId = async (id, vendedorId) => {
  validarIdProducto(id);

  const producto = await productoRepository.buscarPorIdYVendedor(id, vendedorId);

  if (!producto) {
    throw crearError(404, "Producto no encontrado");
  }

  return producto;
};

const actualizarProducto = async (id, data, vendedorId) => {
  validarCamposInventario(data);
  validarIdProducto(id);

  const { nombre, descripcion, categoria, foto, precio, estado } = data;

  if (nombre !== undefined && !String(nombre).trim()) {
    throw crearError(400, "El nombre del producto es obligatorio");
  }

  if (precio !== undefined && !precioEsValido(precio)) {
    throw crearError(400, "El precio debe ser mayor o igual a 0");
  }

  if (estado !== undefined) {
    validarEstadoProducto(estado);

  }

  const datosActualizar = {};
  const codigo = normalizarCodigo(data.codigo);
  if (codigo !== undefined) datosActualizar.codigo = codigo;

  if (nombre !== undefined) datosActualizar.nombre = String(nombre).trim();
  if (descripcion !== undefined) datosActualizar.descripcion = descripcion;
  if (categoria !== undefined) datosActualizar.categoria = categoria;
  if (foto !== undefined) datosActualizar.foto = foto;
  if (precio !== undefined) datosActualizar.precio = precio;
  if (estado !== undefined) datosActualizar.estado = estado;

  const producto = await guardarConCodigo(() => productoRepository.actualizarPorIdYVendedor(
    id,
    vendedorId,
    datosActualizar
  ));

  if (!producto) {
    throw crearError(404, "Producto no encontrado");
  }

  return producto;
};

const actualizarEstadoProducto = async (id, estado, vendedorId) => {
  validarIdProducto(id);

  if (!estado) {
    throw crearError(400, "El estado es obligatorio");
  }

  validarEstadoProducto(estado);


  const producto = await productoRepository.actualizarPorIdYVendedor(
    id,
    vendedorId,
    { estado }
  );

  if (!producto) {
    throw crearError(404, "Producto no encontrado");
  }

  return producto;
};

const eliminarProducto = async (id, vendedorId) => {
  validarIdProducto(id);

  const tienePedidos = await productoRepository.tienePedidosAsociados(
    id,
    vendedorId
  );

  if (tienePedidos) {
    throw crearError(
      409,
      "No se puede eliminar un producto que tiene pedidos asociados"
    );
  }

  const producto = await productoRepository.eliminarPorIdYVendedor(id, vendedorId);

  if (!producto) {
    throw crearError(404, "Producto no encontrado");
  }

  return {
    mensaje: "Producto eliminado correctamente"
  };
};

module.exports = {
  listarCategoriasDisponibles,
  buscarDisponibles,
  crearProducto,
  listarProductos,
  obtenerProductoPorId,
  actualizarProducto,
  actualizarEstadoProducto,
  eliminarProducto
};
