import { BuyerLiveLinkService } from '../../services/buyer-live-link.service';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { ComprasTienda } from './compras-tienda';
import { CarritoService } from '../../services/carrito.service';
import { ComprobanteService } from '../../services/comprobante.service';

describe('Comprobante dentro de la ventana de compras', () => {
  const line: any = { reservaId: 'r', productoId: 'p', producto: 'Blusa', codigo: 'BL-01', cantidad: 1,
    precioCentavos: 35000, estado: 'confirmada', etapa: 'reserva_activa', compradorConfirmadoEn: null,
    venceEn: '2030-01-04T00:00:00Z', estadoPago: 'pendiente' };
  const grupo = () => ({ vendedorId: 's', tienda: 'Tienda propia', reservas: [structuredClone(line)],
    solicitudesPendientes: [], historico: [], totalActivoCentavos: 35000 });
  let api: any, recibos: any;
  const historial = { comprobantes: [], cargaHabilitada: true, almacenamientoConfigurado: true, politicaCorreccion: 'Una corrección.' };
  beforeEach(() => {
    api = { consultar: vi.fn(() => of({ vendedores: [grupo()] })), operar: vi.fn(() => of({})) };
    recibos = { historial: vi.fn(() => of(historial)), subir: vi.fn(() => of({estado:'en_revision'})) };
    Object.defineProperty(URL, 'createObjectURL', { value: vi.fn(() => 'blob:prueba'), configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true });
    TestBed.configureTestingModule({ imports: [ComprasTienda], providers: [provideRouter([]),
      { provide: BuyerLiveLinkService, useValue: { state: () => of({available:false,linked:false}) } },
      { provide: CarritoService, useValue: api }, { provide: ComprobanteService, useValue: recibos },
    ] });
  });
  function create() {
    const f = TestBed.createComponent(ComprasTienda);
    f.componentRef.setInput('vendedorId', 's'); f.componentRef.setInput('open', true); f.detectChanges(); return f;
  }
  it('la reserva aceptada permite pagar sin revisión ni confirmación adicional del comprador', () => {
    const f=create(), c=f.componentInstance;
    expect(c.totalActivasCount).toBe(0); expect(c.totalPorPagarCount).toBe(1);
    expect(c.activeTab).toBe('por_pagar');
    expect(f.nativeElement.textContent).not.toContain('Revisar selección');
    expect(f.nativeElement.textContent).not.toContain('Confirmar compra');
    expect(f.nativeElement.textContent).toContain('Siguiente: enviar comprobante');
    expect(api.operar).not.toHaveBeenCalled();
  });
  it('Siguiente abre la carga de la pieza en el mismo modal sin navegar al perfil', () => {
    const f=create(), c=f.componentInstance;
    const navegar=vi.spyOn(TestBed.inject(Router),'navigateByUrl'); const cerrado=vi.spyOn(c.closed,'emit');
    const boton=Array.from(f.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find(b=>b.textContent?.includes('Siguiente: enviar'))!;
    boton.click(); f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Paso 2 de 2');
    expect(f.nativeElement.querySelectorAll('mio-modal').length).toBe(1);
    expect(f.nativeElement.querySelector('input[type=file]')).toBeTruthy();
    expect(recibos.historial).toHaveBeenCalledWith('r');
    expect(navegar).not.toHaveBeenCalled(); expect(cerrado).not.toHaveBeenCalled();
  });
  it('carga y conserva la ventana hasta recibir respuesta, sin marcar el pago como aprobado', () => {
    const pendiente=new Subject<any>(); recibos.subir.mockReturnValue(pendiente);
    const f=create(), c=f.componentInstance; const cerrado=vi.spyOn(c.closed,'emit');
    c.irAComprobantes(); f.detectChanges();
    const archivo=new File(['imagen'], 'pago.png', {type:'image/png'});
    const input=f.nativeElement.querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(input,'files',{value:[archivo]}); input.dispatchEvent(new Event('change')); f.detectChanges();
    c.comprobantes!.enviar(); f.detectChanges();
    expect(recibos.subir).toHaveBeenCalledWith('r',archivo);
    c.cerrar(); c.volverACompras(); expect(cerrado).not.toHaveBeenCalled(); expect(c.pagoEnCurso).not.toBeNull();
    recibos.historial.mockReturnValue(of({...historial,cargaHabilitada:false,comprobantes:[{_id:'recibo',estado:'en_revision'}]}));
    api.consultar.mockReturnValue(of({vendedores:[{...grupo(),reservas:[{...line,estado:'comprobante_en_revision'}]}]}));
    pendiente.next({estado:'en_revision'}); pendiente.complete(); f.detectChanges();
    expect(f.nativeElement.textContent).toContain('pendiente de revisión de la tienda');
    expect(f.nativeElement.textContent).toContain('Pendiente de revisión');
    expect(f.nativeElement.textContent).not.toContain('Pago aprobado');
    expect(api.operar).not.toHaveBeenCalled(); expect(c.pagoEnCurso).not.toBeNull();
  });
  it('con varias piezas o tiendas exige elegir y no mezcla los comprobantes', () => {
    api.consultar.mockReturnValue(of({vendedores:[grupo(),{...grupo(),vendedorId:'otra',reservas:[{...line,reservaId:'r2'}]}]}));
    const f=create(),c=f.componentInstance; c.irAComprobantes(); expect(c.pagoEnCurso).toBeNull();
    c.abrirComprobante(c.groups[1],c.groups[0].reservas[0]); expect(c.pagoEnCurso).toBeNull();
    c.abrirComprobante(c.groups[1],c.groups[1].reservas[0]); f.detectChanges();
    expect(recibos.historial).toHaveBeenCalledWith('r2'); expect(api.operar).not.toHaveBeenCalled();
  });
  it('volver actualiza las compras y reabrir no conserva una pieza anterior', () => {
    const f=create(),c=f.componentInstance; c.irAComprobantes(); f.detectChanges(); c.volverACompras(); f.detectChanges();
    expect(c.pagoEnCurso).toBeNull(); expect(c.activeTab).toBe('por_pagar'); expect(api.consultar).toHaveBeenCalledTimes(2);
    c.irAComprobantes(); f.componentRef.setInput('open',false); f.detectChanges(); expect(c.pagoEnCurso).toBeNull();
  });
  it('un error de carga mantiene la pieza y no comunica éxito', () => {
    recibos.subir.mockReturnValue(throwError(()=>({error:{mensaje:'Carga no confirmada'}})));
    const f=create(),c=f.componentInstance; c.irAComprobantes(); f.detectChanges();
    const archivo=new File(['imagen'],'pago.png',{type:'image/png'});
    c.comprobantes!.archivo=archivo; c.comprobantes!.enviar(); f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Carga no confirmada'); expect(c.message).toBe(''); expect(c.pagoEnCurso).not.toBeNull();
    expect(api.operar).not.toHaveBeenCalled();
  });
  it('cancelar conserva el servicio y los errores no retiran la reserva localmente', () => {
    const c=create().componentInstance;
    api.operar.mockReturnValueOnce(throwError(()=>({error:{mensaje:'Ya tiene comprobante'}})));
    c.cancel(c.groups[0],c.groups[0].reservas[0]); expect(c.error).toBe('Ya tiene comprobante'); expect(c.groups[0].reservas.length).toBe(1);
    c.cancel(c.groups[0],c.groups[0].reservas[0]); expect(api.operar).toHaveBeenLastCalledWith('cancelar','s',['r']);
  });
});
