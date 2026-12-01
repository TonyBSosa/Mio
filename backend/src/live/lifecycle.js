// Hook instalado únicamente por el host de la Cabina. Sin proveedor real.
let service;
module.exports.install = value => { service = value; };
module.exports.changed = live => {
  if (service && live?.estado !== 'activo') service.stop({ _id: live.vendedorId }, String(live._id), live.estado);
};
