const resumenService = require("../services/resumenService");

const obtenerVendedorId = (req) => req.usuario._id || req.usuario.id;

const responderError = (res, error, mensajeDefault) => {
  if (error.status) {
    return res.status(error.status).json({
      mensaje: error.mensaje
    });
  }

  return res.status(500).json({
    mensaje: mensajeDefault
  });
};

const obtenerResumenPorLive = async (req, res) => {
  try {
    const { liveId } = req.params;
    const vendedorId = obtenerVendedorId(req);

    const resumen = await resumenService.obtenerResumenPorLive(
      liveId,
      vendedorId
    );

    res.json(resumen);
  } catch (error) {
    responderError(res, error, "Error al obtener resumen del Live");
  }
};

module.exports = {
  obtenerIndicadores: async (req, res) => {
    try { res.set('Cache-Control', 'no-store'); res.json(await resumenService.obtenerIndicadores(obtenerVendedorId(req), req.query.finDia, req.query)); }
    catch (error) { responderError(res, error, 'No se pudieron consultar los indicadores'); }
  },
  exportar: async (req,res) => {
    let cursor;
    try {
      const prepared = await resumenService.prepararExportacion(obtenerVendedorId(req),req.query);cursor=prepared.cursor;
      const csv=require('../services/reportePolicy');
      res.set({'Cache-Control':'no-store','Content-Disposition':'attachment; filename="pedidos-mio.csv"','X-Content-Type-Options':'nosniff'}).type('text/csv; charset=utf-8');
      res.write(csv.encabezado);
      for await (const pedido of cursor) {
        if(res.destroyed)break;
        if(!res.write(csv.fila(pedido,prepared.nombres)))await new Promise(resolve=>{
          const done=()=>{res.off('drain',done);res.off('close',done);resolve();};res.once('drain',done);res.once('close',done);
        });
      }
      if(!res.destroyed)res.end();
    } catch(error) {
      require('../services/operationalLog').capture(res,error);
      if(res.headersSent)res.destroy();else responderError(res,error,'No se pudo exportar el reporte. Inténtalo de nuevo.');
    } finally { await cursor?.close(); }
  },
  obtenerResumenPorLive
};
