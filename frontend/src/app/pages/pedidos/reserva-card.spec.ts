import { TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEsHn from '@angular/common/locales/es-HN';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Pedidos } from './pedidos';
import { CabinaService } from '../../services/cabina.service';
import { SolicitudApartado } from '../../services/solicitud-apartado.service';

describe('Tarjeta de reserva y sus acciones existentes', () => {
  beforeEach(() => {
    registerLocaleData(localeEsHn, 'es-HN');
    vi.spyOn(Pedidos.prototype, 'ngOnInit').mockImplementation(() => {});
    TestBed.configureTestingModule({
      imports: [Pedidos],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: LOCALE_ID, useValue: 'es-HN' }],
    });
  });
  afterEach(() => vi.restoreAllMocks());

  function render(estado: SolicitudApartado['estado'] = 'confirmada', liveId?: string) {
    const fixture = TestBed.createComponent(Pedidos);
    const reserva: SolicitudApartado = {
      _id: 'reserva-demo', productoId: 'pieza-demo', productoNombre: 'Soplador de aire comprimido',
      productoCodigo: 'DEMO-600', compradorNombre: 'Comprador de demostración', tiendaNombre: 'Tienda ficticia',
      canalOrigen: liveId ? 'live' : 'vitrina', estado, liveId, precioRegistrado: 600,
      venceEn: '2030-12-22T23:38:00', plazoReservaDias: 3, createdAt: '2030-12-19T23:38:00',
    };
    const comp = fixture.componentInstance;
    comp.solicitudesApartado = [reserva];
    comp.apartadosFiltrados = [reserva];
    comp.detallesApartadosAbiertosIds[reserva._id] = true;
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('.apartado-item-card') as HTMLElement;
    expect(card).toBeTruthy();
    return { fixture, comp, card };
  }

  it('muestra importe y vencimiento de la reserva sin habilitar cobro LIVE para vitrina', () => {
    const { card } = render();
    expect(card.querySelector('[data-tone="success"]')?.textContent).toContain('Reserva confirmada');
    expect(card.querySelector('.apartado-item-card__price')?.textContent).toContain('600.00');
    expect(card.querySelector('.apartado-payment-panel__deadline')?.textContent).toContain('22 dic 2030');
    expect(card.querySelector('.apartado-payment-panel__deadline')?.textContent).toContain('23:38');
    expect(card.textContent).toContain('Comprobante pendiente');
    expect(card.textContent).not.toContain('Registrar cobro externo');
  });

  it.each(['comprobante_en_revision', 'comprobante_rechazado'] as const)(
    'conserva el estado %s sin mostrarlo como comprobante pendiente', estado => {
      const { card } = render(estado);
      expect(card.querySelector('.apartado-payment-panel__status')?.textContent)
        .toContain(estado === 'comprobante_en_revision' ? 'Comprobante en revisión' : 'Comprobante por corregir');
      expect(card.textContent).not.toContain('Comprobante pendiente');
      expect(card.textContent).not.toContain('Registrar cobro externo');
    },
  );

  it('mantiene la confirmación explícita antes de registrar un cobro LIVE', () => {
    const { fixture, comp, card } = render('confirmada', 'live-demo');
    const enviar = vi.spyOn(TestBed.inject(CabinaService), 'action');
    const cobrar = [...card.querySelectorAll('button')].find(b => b.textContent?.includes('Registrar cobro externo'))!;
    cobrar.click(); fixture.detectChanges();
    const confirmar = [...card.querySelectorAll('button')].find(b => b.textContent?.includes('Confirmar cobro'))!;
    expect(confirmar.disabled).toBe(true);
    expect(enviar).not.toHaveBeenCalled();
    expect(comp.decisionApartado?.accion).toBe('cobro_tradicional');
  });
});
