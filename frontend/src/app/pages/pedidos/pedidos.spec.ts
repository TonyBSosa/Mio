import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Pedidos } from './pedidos';
import { SolicitudesApartado } from '../../shared/solicitudes-apartado/solicitudes-apartado';
import { ToastService } from '../../services/toast.service';
import { environment } from '../../../environments/environment';

describe('Gestión de entregas: bolsas, jornadas, local sin fecha fija y aviso con saldo pendiente', () => {
  let http: HttpTestingController;

  const clienteMelissa = {
    _id: '507f1f77bcf86cd799439051',
    nombre: 'Melissa Ochoa',
    telefono: '9988-7766',
  };
  const clienteJosefina = {
    _id: '507f1f77bcf86cd799439052',
    nombre: 'Josefina',
    telefono: '8877-6655',
  };

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', 'token-vendedor');
    localStorage.setItem(
      'usuario',
      JSON.stringify({ _id: '507f1f77bcf86cd799439050', nombre: 'Sofía', rol: 'vendedor' }),
    );
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function crearComponenteConDatos(pedidosIniciales: any[], apartadosIniciales: any[] = []) {
    const fixture = TestBed.createComponent(Pedidos);
    fixture.detectChanges();

    http.expectOne(`${environment.apiUrl}/perfil-vendedor/me`).flush({
      nombrePublico: "Sofia's Store",
      modalidadesEntrega: {
        local: {
          activo: true,
          direccion: 'Bloque C, casa 12',
          horario: 'Sábado de 1:00 PM a 4:00 PM',
        },
        puntoComun: { activo: false, zonasFrecuentes: 'Parque Las Mercedes' },
        encomienda: { activo: false, empresas: 'Cargo Expreso, CAEX', costoReferencia: 90 },
      },
    });
    http.expectOne(`${environment.apiUrl}/lives/activo/actual`).flush(null);
    http.expectOne(`${environment.apiUrl}/clientes`).flush([clienteMelissa, clienteJosefina]);
    http.expectOne(`${environment.apiUrl}/lives`).flush([]);
    http.expectOne(`${environment.apiUrl}/productos`).flush([]);
    http.expectOne(`${environment.apiUrl}/pedidos`).flush(pedidosIniciales);
    http.expectOne(`${environment.apiUrl}/solicitudes-apartado`).flush(apartadosIniciales);
    http.expectOne(`${environment.apiUrl}/solicitudes-apartado/configuracion`).flush({
      plazoReservaDias: 3,
      confirmacionPruebaHabilitada: true,
      motivo: 'Entorno de prueba',
    });
    fixture.detectChanges();
    return fixture;
  }

  it('agrupa múltiples artículos del mismo cliente en una sola bolsa y calcula el saldo por cobrar', () => {
    const fixture = crearComponenteConDatos([
      {
        _id: '507f1f77bcf86cd799439061',
        clienteId: clienteMelissa._id,
        producto: 'Camisa Argentina',
        cantidad: 1,
        precio: 900,
        totalImporte: 900,
        estadoPago: 'pendiente',
        estadoEntrega: 'pendiente',
        planEntrega: {
          tipo: 'local',
          lugar: 'Bloque C, casa 12',
          horario: 'Sábado de 1:00 PM a 4:00 PM',
        },
      },
      {
        _id: '507f1f77bcf86cd799439062',
        clienteId: clienteMelissa._id,
        producto: 'Florero',
        cantidad: 1,
        precio: 500,
        totalImporte: 500,
        estadoPago: 'pagado',
        estadoEntrega: 'pendiente',
        planEntrega: {
          tipo: 'local',
          lugar: 'Bloque C, casa 12',
          horario: 'Sábado de 1:00 PM a 4:00 PM',
        },
      },
      {
        _id: '507f1f77bcf86cd799439063',
        clienteId: clienteJosefina._id,
        producto: 'Sábanas',
        cantidad: 1,
        precio: 750,
        totalImporte: 750,
        estadoPago: 'pagado',
        estadoEntrega: 'pendiente',
      },
    ]);

    const comp = fixture.componentInstance;
    expect(comp.bolsasEntrega.length).toBe(2);

    const bolsaMelissa = comp.bolsasEntrega.find((b) => b.clienteNombre === 'Melissa Ochoa')!;
    expect(bolsaMelissa.pedidos.length).toBe(2);
    expect(bolsaMelissa.totalImporte).toBe(1400);
    expect(bolsaMelissa.montoPendientePago).toBe(900);
    expect(bolsaMelissa.listosParaConfirmar.length).toBe(2);
    expect(bolsaMelissa.resumenModalidad).toBe('Local propio');

    // Las jornadas separan los retiros en local de los artículos aún sin programar
    expect(comp.jornadasEntrega.length).toBe(2);
    expect(comp.jornadasEntrega[0].titulo).toBe('Retiro en local propio');
    expect(comp.jornadasEntrega[1].titulo).toBe('Pendientes de programar');
  });

  it('no inyecta fecha falsa en Local propio e incluye el saldo pendiente en el aviso de WhatsApp', () => {
    const p1 = {
      _id: '507f1f77bcf86cd799439071',
      clienteId: clienteMelissa._id,
      producto: 'Camisa Argentina',
      cantidad: 1,
      precio: 900,
      totalImporte: 900,
      estadoPago: 'pendiente',
      estadoEntrega: 'pendiente',
    };
    const p2 = {
      _id: '507f1f77bcf86cd799439072',
      clienteId: clienteMelissa._id,
      producto: 'Florero',
      cantidad: 1,
      precio: 566,
      totalImporte: 566,
      estadoPago: 'pendiente',
      estadoEntrega: 'pendiente',
    };

    const fixture = crearComponenteConDatos([p1, p2]);
    const comp = fixture.componentInstance;

    // Habilita envío de WhatsApp incluso cuando el pago está pendiente
    expect(comp.puedeEnviarMensajeDirecto(p1)).toBe(true);

    comp.abrirEntrega(p1, false);
    expect(comp.planEntrega.tipo).toBe('local');
    expect(comp.planEntrega.fecha).toBe('');
    expect(comp.planEntrega.lugar).toBe('Bloque C, casa 12');
    expect(comp.pedidosSeleccionadosLote).toEqual([p2._id]);

    const texto = comp.mensajeWhatsAppPreview;
    expect(texto).toContain('Sábado de 1:00 PM a 4:00 PM');
    expect(texto).not.toContain('fecha por confirmar');
    expect(texto).toContain('Monto pendiente del pedido a cancelar en la entrega: L 1,466.00');

    // Al guardar el lote con WhatsApp envía notificarPedidoIds al backend
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    comp.guardarEntrega(true);

    const req = http.expectOne(`${environment.apiUrl}/pedidos/entrega-lote`);
    expect(req.request.body.pedidoIds).toEqual([p1._id, p2._id]);
    expect(req.request.body.planEntrega.fecha).toBeUndefined();
    expect(req.request.body.notificarPedidoIds).toEqual([p1._id, p2._id]);
    req.flush([
      { ...p1, planEntrega: { ...req.request.body.planEntrega, notificadoEn: '2026-11-27T20:00:00Z' } },
      { ...p2, planEntrega: { ...req.request.body.planEntrega, notificadoEn: '2026-11-27T20:00:00Z' } },
    ]);
    openSpy.mockRestore();
  });

  it('muestra mensaje claro en Mis apartados cuando la entrega está solo con modalidad asignada', () => {
    const fixture = TestBed.createComponent(SolicitudesApartado);
    http.expectOne(`${environment.apiUrl}/solicitudes-apartado`).flush([
      {
        _id: 's-solo-mod',
        productoId: 'p1',
        productoNombre: 'Sábanas',
        productoCodigo: 'SAB-01',
        compradorNombre: 'Josefina',
        tiendaNombre: "Sofia's Store",
        estado: 'pagada',
        estadoEntrega: 'pendiente',
        planEntrega: {
          tipo: 'encomienda',
          soloModalidad: true,
        },
        createdAt: '2026-11-27T18:00:00Z',
      },
    ]);
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('Modalidad asignada · Encomienda');
    expect(texto).toContain('confirmará pronto la fecha y detalles');
    expect(texto).not.toContain('Lugar / Destino:');
  });

  it('permite deshacer un cobro desde el Toast y revertirlo desde el estado de pago o bolsa', () => {
    const p1 = {
      _id: '507f1f77bcf86cd799439081',
      clienteId: clienteMelissa._id,
      producto: 'Camisa Argentina',
      cantidad: 2,
      precio: 900,
      totalImporte: 1800,
      estadoPago: 'pendiente',
      estadoEntrega: 'pendiente',
    };

    const fixture = crearComponenteConDatos([p1]);
    const comp = fixture.componentInstance;
    const toastService = TestBed.inject(ToastService);

    comp.seleccionarKpiOperativo('por-cobrar');
    expect(comp.pedidosFiltrados.length).toBe(1);

    // 1. Cobrar: desaparece de "Por cobrar", pero ofrece Deshacer en el Toast
    comp.marcarPagado(p1);
    const reqCobro = http.expectOne(`${environment.apiUrl}/pedidos/${p1._id}/pago`);
    expect(reqCobro.request.body).toEqual({ estadoPago: 'pagado' });
    reqCobro.flush({ ...p1, estadoPago: 'pagado' });

    expect(comp.pedidosFiltrados.length).toBe(0);
    const ultimoToast = toastService.toasts().at(-1);
    expect(ultimoToast?.accion?.etiqueta).toBe('Deshacer');

    // 2. Clic en Deshacer del Toast -> restaura a pendiente y reaparece en "Por cobrar"
    ultimoToast!.accion!.callback();
    const reqUndo = http.expectOne(`${environment.apiUrl}/pedidos/${p1._id}/pago`);
    expect(reqUndo.request.body).toEqual({ estadoPago: 'pendiente' });
    reqUndo.flush({ ...p1, estadoPago: 'pendiente' });

    expect(comp.pedidosFiltrados.length).toBe(1);

    // 3. Cobrar bolsa completa y luego revertir cobro desde la vista de bolsas
    comp.seleccionarKpiOperativo('');
    const bolsa = comp.bolsasEntrega[0];
    comp.cobrarBolsaCompleta(bolsa);
    http
      .expectOne(`${environment.apiUrl}/pedidos/${p1._id}/pago`)
      .flush({ ...p1, estadoPago: 'pagado' });

    const bolsaPagada = comp.bolsasEntrega[0];
    expect(comp.puedeRevertirPagoBolsa(bolsaPagada)).toBe(true);
    comp.revertirCobroBolsa(bolsaPagada);
    const reqRevBolsa = http.expectOne(`${environment.apiUrl}/pedidos/${p1._id}/pago`);
    expect(reqRevBolsa.request.body).toEqual({ estadoPago: 'pendiente' });
    reqRevBolsa.flush({ ...p1, estadoPago: 'pendiente' });
    expect(comp.pedidos[0].estadoPago).toBe('pendiente');
  });

  it('centraliza apartados activos sin esconderlos en <details> y evita duplicar importes convertidos en pedidos', () => {
    const pedidoConvertido = {
      _id: '507f1f77bcf86cd799439091',
      clienteId: clienteMelissa._id,
      reservaSolicitudId: '507f1f77bcf86cd799439095',
      producto: 'Vestido Lino',
      cantidad: 1,
      precio: 650,
      totalImporte: 650,
      estadoPago: 'pagado',
      estadoEntrega: 'pendiente',
    };
    const apartadoConvertido = {
      _id: '507f1f77bcf86cd799439095',
      pedidoId: '507f1f77bcf86cd799439091',
      productoId: 'p-vestido',
      productoNombre: 'Vestido Lino',
      productoCodigo: 'VES-01',
      compradorNombre: 'Melissa Ochoa',
      tiendaNombre: "Sofia's Store",
      estado: 'pagada',
      precioConfirmado: 650,
      createdAt: '2026-12-01T10:00:00Z',
    };
    const apartadoActivoConfirmadoComprador = {
      _id: '507f1f77bcf86cd799439096',
      productoId: 'p-bolso',
      productoNombre: 'Bolso Cuero',
      productoCodigo: 'BOL-02',
      compradorNombre: 'Melissa Ochoa',
      tiendaNombre: "Sofia's Store",
      canalOrigen: 'live',
      estado: 'confirmada',
      compradorConfirmadoEn: '2026-12-01T11:00:00Z',
      precioConfirmado: 450,
      venceEn: '2026-12-04T10:00:00Z',
      createdAt: '2026-12-01T10:30:00Z',
    };

    const fixture = crearComponenteConDatos(
      [pedidoConvertido],
      [apartadoConvertido, apartadoActivoConfirmadoComprador],
    );
    const comp = fixture.componentInstance;

    // Sin secciones <details> ocultas para apartados activos
    expect(fixture.nativeElement.querySelector('details.solicitudes-panel')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Bolso Cuero');
    expect(fixture.nativeElement.textContent).toContain('Confirmado por comprador');

    // No duplica los L 650 del apartado convertido en pedido: 650 + 450 = 1100
    expect(comp.apartadosActivosNoConvertidos.length).toBe(1);
    expect(comp.totalImporteFiltrado).toBe(1100);
    expect(comp.importePendienteCobroConsolidado).toBe(450);

    // Agrupa el apartado activo y el pedido bajo la misma compradora Melissa Ochoa
    const bolsaMelissa = comp.bolsasComerciales.find((b) => b.clienteNombre === 'Melissa Ochoa')!;
    expect(bolsaMelissa.pedidos.length).toBe(1);
    expect(bolsaMelissa.apartados?.length).toBe(1);
    expect(bolsaMelissa.totalConsolidado).toBe(1100);
  });
});
