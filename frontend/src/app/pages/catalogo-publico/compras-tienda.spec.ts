import { BuyerLiveLinkService } from '../../services/buyer-live-link.service';
import { of as buyerLinkOf } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ComprasTienda } from './compras-tienda';
import { CarritoService } from '../../services/carrito.service';
describe('Compras verificadas por tienda', () => {
  const line = {
    reservaId: 'r',
    productoId: 'p',
    producto: 'Blusa',
    codigo: 'BLUSA-01',
    cantidad: 1,
    precioCentavos: 35000,
    estado: 'confirmada',
    etapa: 'reserva_activa',
    venceEn: new Date(Date.now() + 86400000).toISOString(),
    estadoPago: 'pendiente',
  };
  const groups = [
    {
      vendedorId: 's',
      tienda: 'Tienda propia',
      reservas: [line],
      solicitudesPendientes: [],
      historico: [],
      totalActivoCentavos: 35000,
    },
  ];
  let api: any;
  beforeEach(() => {
    api = {
      consultar: vi.fn(() => of({ vendedores: structuredClone(groups) })),
      operar: vi.fn(() => of({})),
    };
    TestBed.configureTestingModule({
      imports: [ComprasTienda],
      providers: [{provide:BuyerLiveLinkService,useValue:{state:()=>buyerLinkOf({available:false,linked:false})}},{ provide: CarritoService, useValue: api }],
    });
  });
  function create() {
    const f = TestBed.createComponent(ComprasTienda);
    f.componentRef.setInput('vendedorId', 's');
    f.componentRef.setInput('open', true);
    f.detectChanges();
    return f;
  }
  it('distingue bolsa, reserva y total del servidor', () => {
    const f = create();
    f.componentRef.setInput('bag', [
      { _id: 'p', nombre: 'Otra pieza', precio: 100, permiteSolicitud: true },
    ]);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('sin reserva');
    expect(f.nativeElement.textContent).toContain('350.00');
    expect(api.consultar).toHaveBeenCalledTimes(1);
  });
  it('revisión y confirmación solo envían IDs, no precios ni cantidades', () => {
    const f = create(),
      c = f.componentInstance;
    c.selected['r'] = true;
    api.operar.mockReturnValueOnce(
      of({
        vendedorId: 's',
        reservaIds: ['r'],
        lineas: [line],
        totalCentavos: 35000,
        pagoGenerado: false,
      }),
    );
    c.review(c.groups[0]);
    expect(api.operar).toHaveBeenCalledWith('revisar', 's', ['r']);
    c.confirm();
    expect(api.operar).toHaveBeenCalledWith('confirmar', 's', ['r']);
    expect(c.message).toContain('Pendiente de pago');
  });
  it('repetir utiliza el mismo conjunto y no calcula stock local', () => {
    const f = create(),
      c = f.componentInstance;
    c.quote = {
      vendedorId: 's',
      reservaIds: ['r'],
      lineas: [line],
      totalCentavos: 35000,
      pagoGenerado: false,
    };
    c.confirm();
    c.repeat();
    expect(api.operar.mock.calls.at(-1)).toEqual(['confirmar', 's', ['r']]);
  });
  it('vencidas y ya confirmadas no se seleccionan para nueva confirmación', () => {
    const c = create().componentInstance;
    expect(c.eligible({ ...line, venceEn: '2020-01-01' })).toBe(false);
    expect(c.eligible({ ...line, compradorConfirmadoEn: new Date().toISOString() })).toBe(false);
  });
  it('errores no muestran éxito optimista ni conservan cotización', () => {
    const c = create().componentInstance;
    c.quote = {
      vendedorId: 's',
      reservaIds: ['r'],
      lineas: [line],
      totalCentavos: 35000,
      pagoGenerado: false,
    };
    api.operar.mockReturnValueOnce(throwError(() => ({ error: { mensaje: 'Reserva vencida' } })));
    c.confirm();
    expect(c.error).toBe('Reserva vencida');
    expect(c.quote).toBeUndefined();
    expect(c.busy).toBe(false);
  });
  it('cancelar usa servicio existente y borra selección', () => {
    const c = create().componentInstance;
    c.selected['r'] = true;
    c.cancel(c.groups[0], line);
    expect(api.operar).toHaveBeenCalledWith('cancelar', 's', ['r']);
    expect(c.selected).toEqual({});
  });
  it('cambiar tienda elimina selección previa y no mezcla grupos', () => {
    const f = create(),
      c = f.componentInstance;
    c.selected['r'] = true;
    f.componentRef.setInput('vendedorId', 'otro');
    f.detectChanges();
    expect(c.selected).toEqual({});
    expect(c.quote).toBeUndefined();
  });
  it('prioriza la tienda visitada al inicio y separa reservas activas de pendientes de pago', () => {
    api.consultar.mockReturnValueOnce(
      of({
        vendedores: [
          {
            vendedorId: 'otra-tienda',
            tienda: 'Zafiro Boutique',
            reservas: [{ ...line, reservaId: 'r-otra', compradorConfirmadoEn: '2026-12-01T10:00:00Z', etapa: 'pendiente_pago' }],
            solicitudesPendientes: [],
            historico: [],
            totalActivoCentavos: 35000,
          },
          {
            vendedorId: 's',
            tienda: 'Tienda visitada',
            reservas: [line],
            solicitudesPendientes: [],
            historico: [],
            totalActivoCentavos: 35000,
          },
        ],
      }),
    );
    const f = create(),
      c = f.componentInstance;
    expect(c.gruposOrdenados[0].vendedorId).toBe('s');
    expect(c.totalActivasCount).toBe(1);
    expect(c.totalPorPagarCount).toBe(1);
  });
});
