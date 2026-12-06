import { of, Subject } from 'rxjs';
import { Pedidos } from './pedidos';
describe('Comprobantes recibidos en pedidos', () => {
  function vista() {
    const v: any = Object.create(Pedidos.prototype);
    v.versionConsultaSolicitudes=0;
    v.solicitudesApartado=[{_id:'r',estado:'confirmada'}];
    v.solicitudApartadoService={listar:vi.fn(()=>of([{_id:'r',estado:'comprobante_en_revision'}]))};
    v.toast={info:vi.fn()}; v.detectorCambios={detectChanges:vi.fn()}; v.filtrarPedidos=vi.fn();
    v.detallesApartadosAbiertosIds={}; v.comprobantesAbiertosIds={};
    return v;
  }
  it('avisa al pasar a revisión, actualiza la fila y abre el comprobante sin repetir el aviso', () => {
    const v=vista();v.listarSolicitudesApartado(false);
    expect(v.solicitudesApartado[0].estado).toBe('comprobante_en_revision');
    expect(v.toast.info).toHaveBeenCalledTimes(1);
    v.listarSolicitudesApartado(false);expect(v.toast.info).toHaveBeenCalledTimes(1);
    v.abrirGestionReserva(v.solicitudesApartado[0]);
    expect(v.detallesApartadosAbiertosIds.r).toBe(true);expect(v.comprobantesAbiertosIds.r).toBe(true);
  });
  it('una consulta vieja no reemplaza una aprobación más reciente', () => {
    const v=vista(), vieja=new Subject<any>(), nueva=new Subject<any>();
    v.solicitudApartadoService.listar.mockReturnValueOnce(vieja).mockReturnValueOnce(nueva);
    v.listarSolicitudesApartado(false);v.listarSolicitudesApartado(false);
    nueva.next([{_id:'r',estado:'pagada',pedidoId:'p'}]);vieja.next([{_id:'r',estado:'comprobante_en_revision'}]);
    expect(v.solicitudesApartado[0].estado).toBe('pagada');expect(v.toast.info).not.toHaveBeenCalled();
    vieja.complete();nueva.complete();
  });
});
