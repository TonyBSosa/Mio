const calcularTotalPedido = (pedido) => {
  const cantidad = Number(pedido.cantidad) || 0;
  const precio = Number(pedido.precio) || 0;

  return cantidad * precio;
};

const tienePlanEntregaCompleto = (pedido) => {
  const pl = pedido?.planEntrega;
  if (!pl || pl.soloModalidad) return false;
  if (pl.tipo === 'local') {
    return Boolean(pl.lugar && String(pl.lugar).trim());
  }
  return Boolean(pl.lugar && pl.fecha);
};

const construirResumen = (liveId, nombreLive, pedidos) => {
  const resumen = pedidos
    .filter((p) => !p.canceladoEn)
    .reduce(
      (acumulador, pedido) => {
        const totalPedido = calcularTotalPedido(pedido);
        const cantidadUnidades = Number(pedido.cantidad) || 1;
        const pagado = pedido.estadoPago === 'pagado';
        const entregado = pedido.estadoEntrega === 'entregado';

        acumulador.totalPedidos += 1;
        acumulador.unidadesVendidas += cantidadUnidades;
        acumulador.totalVendido += totalPedido;

        if (pagado) {
          acumulador.totalPagado += totalPedido;
          acumulador.pedidosPagados += 1;
        } else {
          acumulador.totalPendientePago += totalPedido;
          acumulador.pedidosPendientesPago += 1;
        }

        if (entregado) {
          acumulador.totalEntregados += 1;
          acumulador.entregasProgramadas += 1;
          acumulador.modalidadesEntrega.entregados += 1;
        } else {
          acumulador.totalPendienteEntrega += 1;
          if (tienePlanEntregaCompleto(pedido)) {
            acumulador.entregasProgramadas += 1;
            const tipo = pedido.planEntrega.tipo;
            if (tipo === 'local') {
              acumulador.modalidadesEntrega.local += 1;
            } else if (tipo === 'encomienda') {
              acumulador.modalidadesEntrega.encomienda += 1;
            } else {
              acumulador.modalidadesEntrega.puntoComun += 1;
            }
          } else {
            acumulador.modalidadesEntrega.sinProgramar += 1;
          }
        }

        if (pagado && entregado) {
          acumulador.matrizOperativa.cerrados.pedidos += 1;
          acumulador.matrizOperativa.cerrados.monto += totalPedido;
        } else if (pagado && !entregado) {
          acumulador.matrizOperativa.pagadosPorEntregar.pedidos += 1;
          acumulador.matrizOperativa.pagadosPorEntregar.monto += totalPedido;
        } else if (!pagado && !entregado) {
          acumulador.matrizOperativa.porCobrarYEntregar.pedidos += 1;
          acumulador.matrizOperativa.porCobrarYEntregar.monto += totalPedido;
        } else {
          acumulador.matrizOperativa.entregadosPorCobrar.pedidos += 1;
          acumulador.matrizOperativa.entregadosPorCobrar.monto += totalPedido;
        }

        return acumulador;
      },
      {
        liveId,
        nombreLive,
        totalPedidos: 0,
        unidadesVendidas: 0,
        totalVendido: 0,
        totalPagado: 0,
        pedidosPagados: 0,
        totalPendientePago: 0,
        totalEntregados: 0,
        pedidosPendientesPago: 0,
        totalPendienteEntrega: 0,
        entregasProgramadas: 0,
        modalidadesEntrega: {
          entregados: 0,
          local: 0,
          puntoComun: 0,
          encomienda: 0,
          sinProgramar: 0,
        },
        matrizOperativa: {
          cerrados: { pedidos: 0, monto: 0 },
          pagadosPorEntregar: { pedidos: 0, monto: 0 },
          porCobrarYEntregar: { pedidos: 0, monto: 0 },
          entregadosPorCobrar: { pedidos: 0, monto: 0 },
        },
      },
    );

  resumen.porcentajeCobrado =
    resumen.totalVendido > 0
      ? Math.min(100, Math.max(0, Math.round((resumen.totalPagado / resumen.totalVendido) * 100)))
      : 0;
  resumen.porcentajeEntregado =
    resumen.totalPedidos > 0 ? Math.round((resumen.totalEntregados / resumen.totalPedidos) * 100) : 0;
  resumen.porcentajeProgramado =
    resumen.totalPedidos > 0 ? Math.round((resumen.entregasProgramadas / resumen.totalPedidos) * 100) : 0;
  resumen.ticketPromedio =
    resumen.totalPedidos > 0 ? Math.round(resumen.totalVendido / resumen.totalPedidos) : 0;
  return resumen;
};

const presentarPedido = (pedido) => {
  if (!pedido) return pedido;
  const datos = pedido.toObject ? pedido.toObject() : pedido;
  return { ...datos, totalImporte: calcularTotalPedido(datos) };
};

module.exports = { calcularTotalPedido, construirResumen, presentarPedido };
