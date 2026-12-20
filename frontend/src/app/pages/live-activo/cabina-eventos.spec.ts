import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CabinaEventos } from './cabina-eventos';
import { CabinaService, CabinaState } from '../../services/cabina.service';
import { TikTokLoginService } from '../../services/tiktok-login.service';

describe('Cabina integrada: eventos, reservas y errores', () => {
  const state: CabinaState = {
    liveId: 'live',
    estadoLive: 'activo',
    source: 'SIMULATED',
    startedAt: null,
    config: { captura: true, productosIds: ['p'], destacadoId: 'p' },
    connection: { provider: 'simulated', state: 'connected', retries: 0 },
    stats: {
      comments: 1,
      viewers: 25,
      likes: 7,
      likeEvents: 1,
      gifts: 0,
      followers: 0,
      errors: 0,
      solicitudes: 1,
      reservas: 0,
      reservadoCentavos: 0,
    },
    catalogo: [
      {
        _id: 'p',
        nombre: 'Blusa',
        codigo: 'BLUSA-01',
        precio: 100,
        disponible: true,
        disponibilidad: 'disponible',
      },
    ],
    productosVendedor: [],
    comments: [
      {
        id: 'e',
        content: '<script>neutral</script>',
        username: 'ana.demo',
        nickname: 'Ana',
        sequence: 1,
        receivedAt: new Date().toISOString(),
        tipo: 'clara',
        source: 'SIMULATED',
      },
    ],
    solicitudes: [
      {
        _id: 'o',
        username: 'ana.demo',
        content: 'Mío BLUSA-01',
        tipo: 'clara',
        solicitudId: 'r',
        estado: 'pendiente',
        revisada: false,
        createdAt: new Date().toISOString(),
      },
    ],
  };
  let api: {
    state: ReturnType<typeof vi.fn>;
    watch: ReturnType<typeof vi.fn>;
    action: ReturnType<typeof vi.fn>;
    config: ReturnType<typeof vi.fn>;
  };
  let closed: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    closed = vi.fn();
    api = {
      state: vi.fn(() => of(structuredClone(state))),
      watch: vi.fn(() => ({ removeAllListeners: vi.fn(), disconnect: closed })),
      action: vi.fn(() => of({})),
      config: vi.fn(() => of({})),
    };
    TestBed.configureTestingModule({
      imports: [CabinaEventos],
      providers: [{ provide: CabinaService, useValue: api },{provide:TikTokLoginService,useValue:{authorizeLiveProfile:vi.fn(async()=>{})}}],
    });
  });
  function create() {
    const f = TestBed.createComponent(CabinaEventos);
    f.componentRef.setInput('liveId', 'live');
    f.detectChanges();
    return f;
  }
  it('LIVE beta reutiliza catálogo/reservas y oculta inyección, proveedores manuales y cobro',()=>{
    api.state.mockReturnValue(of({...structuredClone(state),observationOnly:true,reservationsEnabled:true,source:'TIKTOK_LIVE',
      config:{providerMode:'tiktok',handle:'seller',productosIds:['p']},connection:{provider:'tiktok',state:'disconnected',retries:0},solicitudes:[{...state.solicitudes[0],estado:'confirmada'}]}));
    const f=create();const text=f.nativeElement.textContent;
    expect(text).toContain('Solicitudes y reservas');expect(text).not.toContain('Solo observación.');
    expect(text).toContain('Conversación y reservas en vivo');expect(text).toContain('procesar solicitudes según la configuración de la cabina');
    expect(text).not.toContain('sin reservas automáticas');expect(text).not.toContain('Observación TikTok LIVE');
    expect(text).not.toContain('Simulador DEV');expect(text).not.toContain('Cuenta de referencia');expect(text).not.toContain('Cobro recibido');
  });
  it('conecta su LIVE solo con consentimiento y sin enviar identidad o username', async()=>{
    api.state.mockReturnValue(of({...structuredClone(state),observationOnly:true,source:'TIKTOK_LIVE',externalCaptureAllowed:true,
      config:{providerMode:'tiktok',handle:'verified.seller'},connection:{provider:'tiktok',state:'disconnected',retries:0}}));
    const f=create(),el=f.nativeElement as HTMLElement;
    const button=Array.from(el.querySelectorAll('button')).find(b=>b.textContent?.includes('Conectar LIVE de TikTok'))!;
    expect(button.disabled).toBe(true);await f.componentInstance.connect();expect(api.action).not.toHaveBeenCalled();
    const check=el.querySelector('input[type=checkbox]') as HTMLInputElement;
    check.checked=true;check.dispatchEvent(new Event('change'));f.detectChanges();
    expect(button.disabled).toBe(false);await f.componentInstance.connect();
    expect(api.action).toHaveBeenCalledWith('live','connect',{consentimiento:true});
  });
  it('si falta username autoriza perfil en el flujo existente y conecta desde el mismo botón',async()=>{
    const ready={...structuredClone(state),observationOnly:true,source:'TIKTOK_LIVE' as const,externalCaptureAllowed:true,
      config:{providerMode:'tiktok' as const,handle:'verified.seller'},connection:{provider:'tiktok',state:'connected',retries:0}};
    api.state.mockReturnValue(of({...ready,profileRequired:true,externalCaptureAllowed:false,config:{providerMode:'tiktok'},connection:{provider:'tiktok',state:'disconnected',retries:0}}));
    api.action.mockReturnValue(of(ready));
    const f=create();f.componentInstance.liveConsent=true;
    await f.componentInstance.connect();
    expect(TestBed.inject(TikTokLoginService).authorizeLiveProfile).toHaveBeenCalledWith(true);
    expect(api.action).toHaveBeenCalledWith('live','connect',{consentimiento:true});
    expect(f.componentInstance.state?.config.handle).toBe('verified.seller');
  });
  it('observación real conserva chat escapado, hora y controles sin opciones comerciales', () => {
    api.state.mockReturnValue(of({...structuredClone(state),observationOnly:true,source:'TIKTOK_LIVE',
      config:{providerMode:'tiktok',handle:'authorized.seller'},externalCaptureAllowed:true,
      connection:{provider:'tiktok',state:'connected',retries:0}}));
    const f=create(), el=f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Observación TikTok LIVE · @authorized.seller');
    expect(el.textContent).toContain('Solo observación');
    expect(el.textContent).toContain('@ana.demo');
    expect(el.querySelector('time')?.textContent).toMatch(/\d{2}:\d{2}:\d{2}/);
    expect(el.querySelector('script')).toBeNull();
    expect(el.textContent).not.toContain('Aceptación de nuevas solicitudes');
    expect(el.textContent).not.toContain('Configuración secundaria');
    const disconnect=Array.from(el.querySelectorAll('button')).find(b=>b.textContent?.includes('Desconectar canal'));
    disconnect?.click();expect(api.action).toHaveBeenCalledWith('live','disconnect');
  });
  it('renderiza simulación, datos escapados y separa reserva de pago', () => {
    const f = create(),
      el = f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('SIMULACIÓN');
    expect(el.textContent).toContain('Reservado · sin cobrar');
    expect(el.querySelector('script')).toBeNull();
    expect(el.textContent).toContain('<script>neutral</script>');
    expect(f.componentInstance.featured?.codigo).toBe('BLUSA-01');
  });
  it('acepta mediante API y refresca desde backend sin alterar inventario local', () => {
    const f = create();
    f.componentInstance.decide('r', 'confirmar');
    expect(api.action).toHaveBeenCalledWith('live', 'requests/r', { accion: 'confirmar' });
    expect(f.componentInstance.state?.stats.reservas).toBe(0);
  });
  it('repite el mismo ID de evento al probar deduplicación', () => {
    const f = create();
    f.componentInstance.send();
    f.componentInstance.repeat();
    expect(api.action.mock.calls[0][2].id).toBe(api.action.mock.calls[1][2].id);
  });
  it('simula dos compradores con eventos distintos sin aceptar automáticamente', () => {
    const f = create();
    f.componentInstance.concurrent();
    expect(api.action.mock.calls[0][2].username).toBe('ana.demo');
    expect(api.action.mock.calls[1][2].username).toBe('bea.demo');
    expect(api.action.mock.calls[0][2].id).not.toBe(api.action.mock.calls[1][2].id);
  });
  it('error de concurrencia no aplica reservas optimistas y permite actualizar', () => {
    const f = create();
    api.action.mockReturnValueOnce(
      throwError(() => ({ error: { mensaje: 'Pieza ya reservada' } })),
    );
    f.componentInstance.decide('r', 'confirmar');
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Pieza ya reservada');
    expect(f.componentInstance.busy).toBe(false);
  });
  it('flag deshabilitado deja la captura manual disponible y no abre sockets', () => {
    api.state.mockReturnValue(throwError(() => ({ status: 503 })));
    const f = create();
    expect(f.nativeElement.textContent).toContain('captura manual sigue disponible');
    expect(api.watch).not.toHaveBeenCalled();
  });
  it('actualizaciones de socket mantienen selección de revisión y limpia conexión al salir', () => {
    const f = create();
    f.componentInstance.reviewProducts['o'] = 'p';
    api.watch.mock.calls[0][1]({
      ...structuredClone(state),
      stats: { ...state.stats, reservas: 1 },
    });
    expect(f.componentInstance.reviewProducts['o']).toBe('p');
    expect(f.componentInstance.state?.stats.reservas).toBe(1);
    f.destroy();
    expect(closed).toHaveBeenCalledOnce();
  });
  it('traduce estados técnicos de conexión y diferencia modo manual y automático', () => {
    const f = create(),
      el = f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Conectado');
    expect(el.textContent).not.toContain('connected ·');
    expect(el.textContent).toContain('Manual');
    expect(el.textContent).toContain('Automática');
  });

  it('distingue OFFLINE/ROOM_NOT_FOUND como temporales y RECONNECT_LIMIT como bloqueo definitivo', () => {
    api.state.mockReturnValue(of({
      ...structuredClone(state),
      observationOnly: true,
      reservationsEnabled: true,
      source: 'TIKTOK_LIVE',
      connection: { provider: 'tiktok', state: 'error', retries: 0, errorCode: 'OFFLINE' },
    }));
    const f = create();
    expect(f.componentInstance.bloqueoDefinitivoReconexion).toBe(false);
    expect(f.nativeElement.textContent).toContain('Aún no detectamos tu transmisión en vivo en TikTok');
    expect(f.nativeElement.textContent).not.toContain('Este evento ya no puede reconectarse');

    f.componentInstance.receive({
      ...structuredClone(state),
      observationOnly: true,
      reservationsEnabled: true,
      source: 'TIKTOK_LIVE',
      connection: { provider: 'tiktok', state: 'error', retries: 2, errorCode: 'RECONNECT_LIMIT' },
    });
    f.detectChanges();
    expect(f.componentInstance.bloqueoDefinitivoReconexion).toBe(true);
    expect(f.nativeElement.textContent).toContain(
      'Este evento ya no puede reconectarse. Finaliza el evento actual y crea uno nuevo para continuar transmitiendo.',
    );
  });

  it('informa explícitamente cuando el inventario supera el límite de 100 piezas por LIVE', () => {
    api.state.mockReturnValue(of({
      ...structuredClone(state),
      observationOnly: true,
      reservationsEnabled: true,
      source: 'TIKTOK_LIVE',
      limiteCatalogoLive: 100,
      totalElegibles: 145,
      catalogoTruncado: true,
    }));
    const f = create();
    expect(f.nativeElement.textContent).toContain('Límite de 100 piezas por LIVE alcanzado');
    expect(f.nativeElement.textContent).toContain('145 piezas disponibles');
  });
});
