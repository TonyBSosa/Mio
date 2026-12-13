import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Resumen } from './resumen';

describe('Indicadores comerciales del servidor', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [Resumen], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('consume la comparativa del servidor y conserva búsqueda, estado y solo ventas', () => {
    const comp = TestBed.createComponent(Resumen).componentInstance;
    comp.cargarComparativa();
    const req = TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/resumen/indicadores'));
    const fin = new Date(req.request.params.get('finDia')!);
    expect(fin.getUTCHours()).toBe(6);
    req.flush({ comparativa: [
      { id: 'a', nombre: 'Feria', estado: 'activo', totalPedidos: 2, totalVendido: 321, totalPagado: 100, totalPendientePago: 221, porcentajeCobrado: 31 },
      { id: 'b', nombre: 'Domingo', estado: 'programado', totalPedidos: 0, totalVendido: 0 },
    ] });
    expect(comp.comparativaLivesBase[0].totalVendido).toBe(321);
    expect(comp.comparativaLivesBase[0].porcentajeCobrado).toBe(31);
    comp.soloConVentas = true;
    expect(comp.comparativaLivesFiltrada.map(f => f.id)).toEqual(['a']);
    comp.busquedaLive = 'domingo';
    expect(comp.comparativaLivesFiltrada).toEqual([]);
    comp.soloConVentas = false;
    expect(comp.comparativaLivesFiltrada.map(f => f.id)).toEqual(['b']);
    comp.filtroEstadoLive = 'activo';
    expect(comp.comparativaLivesFiltrada).toEqual([]);
  });

  it('informa fallos de comparativa y descarta datos anteriores', () => {
    const comp = TestBed.createComponent(Resumen).componentInstance;
    comp.indicadores = { comparativa: [{ id: 'anterior', totalVendido: 99 }] };
    comp.cargarComparativa();
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/resumen/indicadores'))
      .flush({ mensaje: 'Servicio temporalmente no disponible' }, { status: 503, statusText: 'Unavailable' });
    expect(comp.comparativaLivesBase).toEqual([]);
    expect(comp.error).toContain('no disponible');
  });

  it('construye los anillos interactivos, el embudo de cierre y la matriz operativa 2x2', () => {
    const comp = TestBed.createComponent(Resumen).componentInstance;
    comp.resumen = {
      nombreLive: 'Resumen general de la tienda',
      totalPedidos: 14,
      totalVendido: 10525,
      totalPagado: 7326,
      totalPendientePago: 3199,
      pedidosPagados: 9,
      pedidosPendientesPago: 5,
      totalEntregados: 2,
      totalPendienteEntrega: 12,
      entregasProgramadas: 8,
      porcentajeCobrado: 70,
      porcentajeEntregado: 14,
      ticketPromedio: 752,
      modalidadesEntrega: {
        entregados: 2,
        local: 3,
        puntoComun: 2,
        encomienda: 1,
        sinProgramar: 6,
      },
      matrizOperativa: {
        cerrados: { pedidos: 2, monto: 1250 },
        pagadosPorEntregar: { pedidos: 7, monto: 6076 },
        porCobrarYEntregar: { pedidos: 5, monto: 3199 },
        entregadosPorCobrar: { pedidos: 0, monto: 0 },
      },
    };

    expect(comp.segmentosFinanzas.map(s => s.clave)).toEqual(['pagado', 'pendiente']);
    expect(comp.segmentosFinanzas[0].porcentaje).toBe(70);
    expect(comp.segmentosFinanzas[1].filtroRuta).toBe('por-cobrar');
    expect(comp.centroDonutFinanzas).toEqual({ valor: '70%', etiqueta: 'Cobrado' });

    comp.segmentoFinanzasHover = 'pendiente';
    expect(comp.centroDonutFinanzas).toEqual({ valor: '30%', etiqueta: 'Por cobrar' });

    expect(comp.segmentosEntregas.map(s => s.clave)).toEqual([
      'entregados',
      'local',
      'puntoComun',
      'encomienda',
      'sinProgramar',
    ]);
    expect(comp.centroDonutEntregas).toEqual({ valor: '14%', etiqueta: 'Entregado' });
    comp.segmentoEntregasHover = 'sinProgramar';
    expect(comp.centroDonutEntregas).toEqual({ valor: '6', etiqueta: 'Sin programar' });

    expect(comp.etapasEmbudo.map(e => e.porcentaje)).toEqual([100, 64, 14]);
    expect(comp.matrizTarjetas.pagadosPorEntregar).toEqual({ pedidos: 7, monto: 6076 });
    expect(comp.matrizTarjetas.porCobrarYEntregar).toEqual({ pedidos: 5, monto: 3199 });
  });
});

describe('Embudo acumulativo del estado actual',()=>{
  beforeEach(()=>TestBed.configureTestingModule({imports:[Resumen],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting()]}));
  it('cuenta pagados y entregados como subconjunto, sin sumar entregados por cobrar',()=>{
    const c=TestBed.createComponent(Resumen).componentInstance;
    c.resumen={totalPedidos:4,pedidosPagados:2,totalEntregados:2,matrizOperativa:{cerrados:{pedidos:1,monto:100},entregadosPorCobrar:{pedidos:1,monto:100}}};
    expect(c.etapasEmbudo.map(e=>e.cantidadTexto)).toEqual(['4','2 de 4','1 de 4']);
    expect(c.etapasEmbudo.map(e=>e.porcentaje)).toEqual([100,50,25]);
    expect(c.matrizTarjetas.entregadosPorCobrar.pedidos).toBe(1);
    c.resumen={totalPedidos:0,pedidosPagados:0};
    expect(c.etapasEmbudo.map(e=>e.porcentaje)).toEqual([0,0,0]);
  });
});

describe('Filtros, carreras y exportación del resumen', () => {
  beforeEach(() => TestBed.configureTestingModule({imports:[Resumen],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting()]}));
  afterEach(()=>{TestBed.inject(HttpTestingController).verify();vi.restoreAllMocks();});
  it('cancela respuestas anteriores y conserva una sola población aplicada',()=>{
    const c=TestBed.createComponent(Resumen).componentInstance,h=TestBed.inject(HttpTestingController);
    c.consultarResumen(true);
    const first=h.expectOne(r=>r.url.endsWith('/resumen/indicadores'));
    c.desde='2026-11-16';c.hasta='2026-11-30';c.consultarResumen(true);
    expect(first.cancelled).toBe(true);
    const next=h.expectOne(r=>r.url.endsWith('/resumen/indicadores'));
    expect(next.request.params.get('desde')).toBe('2026-11-16');
    next.flush({resumen:{totalPedidos:4,totalVendido:370},comparativa:[],reservas:{total:4,estados:{confirmada:1,expirada:1,cancelada:1,pagada:1}}});
    expect(c.resumen.totalVendido).toBe(370);expect(c.filtrosPendientes).toBe(false);
    c.hasta='2026-12-01';expect(c.filtrosPendientes).toBe(true);
    c.exportarPedidos();h.expectNone(r=>r.url.endsWith('/resumen/exportar'));
    expect(c.distribucionReservas.find(r=>r.estado==='expirada')?.porcentaje).toBe(25);
  });
  it('calcula quincenas de febrero y evita rangos incompletos',()=>{
    const c=TestBed.createComponent(Resumen).componentInstance,h=TestBed.inject(HttpTestingController);
    c.periodo='segunda';c.mes='2028-02';c.aplicarPeriodo();
    const req=h.expectOne(r=>r.url.endsWith('/resumen/indicadores'));
    expect(req.request.params.get('desde')).toBe('2028-02-16');expect(req.request.params.get('hasta')).toBe('2028-02-29');
    req.flush({resumen:{totalPedidos:0},comparativa:[]});
    c.desde='2028-02-16';c.hasta='';c.consultarResumen();
    expect(c.resumen).toBeNull();expect(c.error).toContain('fecha inicial');h.expectNone(r=>r.url.endsWith('/resumen/indicadores'));
  });
  it('exporta solo filtros aplicados y muestra un error sin confirmar descargas fallidas',()=>{
    const c=TestBed.createComponent(Resumen).componentInstance,h=TestBed.inject(HttpTestingController);
    c.consultarResumen(true);h.expectOne(r=>r.url.endsWith('/resumen/indicadores')).flush({resumen:{totalPedidos:0},comparativa:[]});
    c.exportarPedidos();expect(c.exportando).toBe(true);c.exportarPedidos();
    const req=h.expectOne(r=>r.url.endsWith('/resumen/exportar'));expect(req.request.params.get('liveId')).toBe('todos');
    req.flush(new Blob(['fallo']),{status:503,statusText:'Unavailable'});
    expect(c.exportando).toBe(false);expect(c.error).toContain('No se pudo exportar');
  });
});
