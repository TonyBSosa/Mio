import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { UsuariosAdmin } from './usuarios';
import { UsuarioService } from '../../../services/usuario.service';
import { AuthService } from '../../../services/auth.service';

describe('ADM-01 administración funcional', () => {
  const user = {
    _id: 'u1',
    nombre: 'Cuenta sintética',
    email: 'test@example.invalid',
    rol: 'cliente',
    roles: ['cliente'],
    estado: 'activo',
    emailVerifiedAt: null,
    authenticationMode: 'local',
    protegida: false,
    createdAt: '2026-12-04T12:00:00Z',
    updatedAt: '2026-12-04T12:00:00Z',
  };
  const page = { items: [user], page: 1, limit: 20, total: 21 };
  let service: any;
  beforeEach(() => {
    service = {
      listarUsuarios: vi.fn(() => of(page)),
      detalle: vi.fn(() => of(user)),
      historial: vi.fn(() => of({ items: [], page: 1, limit: 10, total: 0 })),
      accion: vi.fn(() => of({ usuario: { ...user, estado: 'bloqueado' }, resultado: 'aplicado' })),
    };
    TestBed.configureTestingModule({
      imports: [UsuariosAdmin],
      providers: [
        { provide: UsuarioService, useValue: service },
        { provide: AuthService, useValue: { logout: vi.fn() } },
      ],
    });
  });
  it('listado paginado y filtros viajan al servidor; sin controles de contraseña ni roles', async () => {
    const f = TestBed.createComponent(UsuariosAdmin),
      c = f.componentInstance;
    c.q = 'Ana';
    c.rol = 'vendedor';
    c.estado = 'suspendido';
    c.verificado = 'no';
    await c.listarUsuarios(2);
    f.detectChanges();
    expect(service.listarUsuarios).toHaveBeenCalledWith({
      q: 'Ana',
      rol: 'vendedor',
      estado: 'suspendido',
      verificado: 'no',
      page: 2,
      limit: 20,
    });
    expect(f.nativeElement.querySelector('input[type=password]')).toBeNull();
    expect(f.nativeElement.textContent).not.toContain('Nuevo usuario');
  });
  it('ficha carga detalle e historial y exige motivo y confirmación', async () => {
    const c = TestBed.createComponent(UsuariosAdmin).componentInstance;
    await c.abrirFicha(user._id);
    await c.ejecutar();
    expect(service.accion).not.toHaveBeenCalled();
    c.motivo = 'Soporte de seguridad';
    c.confirmar = true;
    await c.ejecutar();
    expect(service.accion).toHaveBeenCalledWith(
      user._id,
      'bloquear',
      'Soporte de seguridad',
      undefined,
    );
    expect(c.seleccion()?.estado).toBe('bloqueado');
    expect(c.confirmar).toBe(false);
  });
  it('cuenta administrativa protegida no muestra acciones ni ejecuta solicitudes', async () => {
    const f = TestBed.createComponent(UsuariosAdmin),
      c = f.componentInstance;
    c.seleccion.set({ ...user, protegida: true });
    c.motivo = 'No permitido';
    c.confirmar = true;
    await c.ejecutar();
    f.detectChanges();
    expect(service.accion).not.toHaveBeenCalled();
    expect(f.nativeElement.querySelector('textarea')).toBeNull();
    expect(f.nativeElement.textContent).toContain('Cuenta administrativa protegida');
  });
  it('suspensión exige fecha futura y envía instante UTC', async () => {
    const c = TestBed.createComponent(UsuariosAdmin).componentInstance;
    c.seleccion.set(user);
    c.accion = 'suspender';
    c.motivo = 'Suspensión de prueba';
    c.confirmar = true;
    c.hasta = '';
    await c.ejecutar();
    expect(service.accion).not.toHaveBeenCalled();
    const future = new Date(Date.now() + 3600000);
    c.hasta = future.toISOString();
    await c.ejecutar();
    expect(service.accion).toHaveBeenCalledWith(
      user._id,
      'suspender',
      'Suspensión de prueba',
      future.toISOString(),
    );
  });
  it('correo aceptado no se presenta como entregado; resultado desconocido no se reintenta', async () => {
    const c = TestBed.createComponent(UsuariosAdmin).componentInstance;
    c.seleccion.set(user);
    c.accion = 'recuperar-password';
    c.motivo = 'Solicitud de soporte';
    c.confirmar = true;
    service.accion.mockReturnValue(of({ usuario: user, resultado: 'aceptado' }));
    await c.ejecutar();
    expect(c.mensaje()).toContain('entrega al buzón no está confirmada');
    c.motivo = 'Otra solicitud';
    c.confirmar = true;
    service.accion.mockReturnValue(
      throwError(() => ({ error: { mensaje: 'Resultado sin confirmar; consulta historial' } })),
    );
    await c.ejecutar();
    expect(service.accion).toHaveBeenCalledTimes(2);
    expect(c.error()).toContain('consulta historial');
  });

  it('abre ficha y confirmación una vez renderizados los diálogos nativos', async () => {
    const f = TestBed.createComponent(UsuariosAdmin), c = f.componentInstance;
    f.detectChanges(); await f.whenStable();
    await c.abrirFicha(user._id); f.detectChanges(); await f.whenStable();
    expect(f.nativeElement.querySelector('.user-drawer')?.hasAttribute('open')).toBe(true);
    c.abrirConfirmacion('bloquear'); f.detectChanges(); await f.whenStable();
    expect(f.nativeElement.querySelector('.action-modal')?.hasAttribute('open')).toBe(true);
  });

  it('no cambia la cuenta ni la acción mientras una solicitud administrativa está en curso', async () => {
    const f = TestBed.createComponent(UsuariosAdmin), c = f.componentInstance;
    const response = new Subject<unknown>();
    service.accion.mockReturnValue(response);
    c.seleccion.set(user); c.accion = 'bloquear'; c.motivo = 'Soporte autorizado'; c.confirmar = true;
    const pending = c.ejecutar();
    expect(c.ejecutandoAccion()).toBe(true);
    c.cerrarFicha(); await c.abrirFicha('otra-cuenta'); c.abrirConfirmacion('banear');
    expect(c.seleccion()?._id).toBe(user._id); expect(c.accion).toBe('bloquear');
    expect(service.detalle).not.toHaveBeenCalled();
    response.next({ usuario: { ...user, estado: 'bloqueado' }, resultado: 'aplicado' }); response.complete();
    await pending;
    expect(c.ejecutandoAccion()).toBe(false); expect(service.accion).toHaveBeenCalledTimes(1);
  });

  it('no ofrece recuperación ni verificación cuando el backend restringe la cuenta', () => {
    const c = TestBed.createComponent(UsuariosAdmin).componentInstance;
    c.seleccion.set({ ...user, estado: 'bloqueado' });
    expect(c.accionesPorGrupo().recuperacion).toEqual([]);
    expect(c.accionesPorGrupo().seguridad.map(a => a.id)).toEqual(['desbloquear']);
  });

  it('muestra "Comprador" en lugar de "cliente" y omite desglose global si hay paginación parcial', async () => {
    const f = TestBed.createComponent(UsuariosAdmin);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();

    const text = f.nativeElement.textContent as string;
    expect(text).toContain('Administración de usuarios');
    expect(text).toContain('Comprador');
    expect(text).not.toContain('compradores');
  });

  it('muestra indicadores exactos cuando el listado completo cabe sin filtros', async () => {
    service.listarUsuarios.mockReturnValue(
      of({
        items: [
          user,
          { ...user, _id: 'u2', roles: ['vendedor'], estado: 'bloqueado' },
        ],
        page: 1,
        limit: 20,
        total: 2,
      }),
    );
    const f = TestBed.createComponent(UsuariosAdmin);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();

    const text = f.nativeElement.textContent as string;
    expect(text).toContain('compradores');
    expect(text).toContain('vendedores');
    expect(text).toContain('restringidas');
  });

  it('agrupa acciones aplicables al estado y muestra advertencia de baneo solo al banear', async () => {
    const f = TestBed.createComponent(UsuariosAdmin);
    const c = f.componentInstance;
    await c.abrirFicha(user._id);
    f.detectChanges();

    const gruposActivo = c.accionesPorGrupo();
    expect(gruposActivo.seguridad.map((a) => a.id)).toEqual(['revocar-sesiones']);
    expect(gruposActivo.restricciones.map((a) => a.id)).toEqual(['bloquear', 'suspender', 'banear']);

    c.abrirConfirmacion('bloquear');
    f.detectChanges();
    expect(f.nativeElement.textContent).not.toContain('Advertencia de baneo permanente');

    c.abrirConfirmacion('banear');
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Advertencia de baneo permanente');
  });
});
