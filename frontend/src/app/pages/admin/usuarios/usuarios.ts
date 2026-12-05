import { afterNextRender, Component, computed, ElementRef, inject, Injector, OnInit, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import {
  AdminAction,
  AdminAudit,
  AdminUser,
  Page,
  UsuarioService,
} from '../../../services/usuario.service';

export interface ActionOption {
  id: AdminAction;
  label: string;
  description: string;
  group: 'seguridad' | 'recuperacion' | 'restricciones';
  tone: 'neutral' | 'brand' | 'warning' | 'danger';
  reversible: boolean;
}

const ACTION_CATALOG: Record<AdminAction, ActionOption> = {
  'revocar-sesiones': {
    id: 'revocar-sesiones',
    label: 'Revocar sesiones',
    description: 'Cierra todas las sesiones activas de la cuenta sin restringir su acceso.',
    group: 'seguridad',
    tone: 'warning',
    reversible: true,
  },
  desbloquear: {
    id: 'desbloquear',
    label: 'Desbloquear acceso',
    description: 'Restaura el acceso a la cuenta y reactiva su perfil vendedor previo si aplica.',
    group: 'seguridad',
    tone: 'brand',
    reversible: true,
  },
  'reenviar-verificacion': {
    id: 'reenviar-verificacion',
    label: 'Reenviar verificación',
    description: 'Envía un nuevo enlace de verificación al correo registrado.',
    group: 'recuperacion',
    tone: 'neutral',
    reversible: true,
  },
  'recuperar-password': {
    id: 'recuperar-password',
    label: 'Enviar recuperación',
    description: 'Envía un enlace de restablecimiento de contraseña al correo registrado.',
    group: 'recuperacion',
    tone: 'neutral',
    reversible: true,
  },
  bloquear: {
    id: 'bloquear',
    label: 'Bloquear acceso',
    description: 'Impide el acceso y revoca sesiones hasta que un administrador la desbloquee.',
    group: 'restricciones',
    tone: 'warning',
    reversible: true,
  },
  suspender: {
    id: 'suspender',
    label: 'Suspender temporalmente',
    description: 'Restringe el acceso hasta la fecha y hora indicada (máximo 366 días).',
    group: 'restricciones',
    tone: 'warning',
    reversible: true,
  },
  banear: {
    id: 'banear',
    label: 'Banear permanentemente',
    description: 'Bloqueo definitivo e irreversible dentro de ADM-01. No admite reactivación.',
    group: 'restricciones',
    tone: 'danger',
    reversible: false,
  },
};

@Component({
  selector: 'app-usuarios-admin',
  imports: [FormsModule, DatePipe],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class UsuariosAdmin implements OnInit {
  private service = inject(UsuarioService);
  private auth = inject(AuthService);
  private injector = inject(Injector);

  private drawerRef = viewChild<ElementRef<HTMLDialogElement>>('drawerDialog');
  private confirmRef = viewChild<ElementRef<HTMLDialogElement>>('confirmDialog');

  usuarios = signal<Page<AdminUser>>({ items: [], page: 1, limit: 20, total: 0 });
  historial = signal<Page<AdminAudit>>({ items: [], page: 1, limit: 10, total: 0 });
  seleccion = signal<AdminUser | null>(null);
  cargando = signal(false);
  cargandoFicha = signal(false);
  ejecutandoAccion = signal(false);
  error = signal('');
  mensaje = signal('');
  modalError = signal('');
  modalAbierto = signal(false);

  q = '';
  rol = '';
  estado = '';
  verificado = '';
  private _accion = signal<AdminAction>('bloquear');
  get accion(): AdminAction {
    return this._accion();
  }
  set accion(value: AdminAction) {
    this._accion.set(value);
  }
  motivo = '';
  hasta = '';
  confirmar = false;

  readonly hayFiltrosActivos = computed(() => {
    void this.usuarios();
    return Boolean(this.q.trim() || this.rol || this.estado || this.verificado);
  });

  /**
   * Indicadores globales solo cuando el conjunto cargado representa la totalidad
   * real de cuentas (sin filtros activos y sin paginación parcial).
   */
  readonly resumenExacto = computed(() => {
    const page = this.usuarios();
    const sinFiltros = !this.q.trim() && !this.rol && !this.estado && !this.verificado;
    if (!sinFiltros || page.total !== page.items.length || page.total === 0) {
      return null;
    }
    let compradores = 0;
    let vendedores = 0;
    let restringidas = 0;
    for (const u of page.items) {
      if (u.roles.includes('cliente')) compradores++;
      if (u.roles.includes('vendedor')) vendedores++;
      if (u.estado === 'bloqueado' || u.estado === 'suspendido' || u.estado === 'baneado') {
        restringidas++;
      }
    }
    return { total: page.total, compradores, vendedores, restringidas };
  });

  readonly totalPaginas = computed(() => {
    const { total, limit } = this.usuarios();
    return Math.max(1, Math.ceil(total / (limit || 20)));
  });

  readonly rangoVisible = computed(() => {
    const { items, page, limit, total } = this.usuarios();
    if (!items.length || !total) return { desde: 0, hasta: 0 };
    const desde = (page - 1) * limit + 1;
    const hasta = desde + items.length - 1;
    return { desde, hasta };
  });

  readonly accionActual = computed(() => ACTION_CATALOG[this.accion]);

  readonly accionesPorGrupo = computed(() => {
    const u = this.seleccion();
    if (!u || u.protegida || u.estado === 'baneado' || u.estado === 'baja') {
      return { seguridad: [], recuperacion: [], restricciones: [] };
    }
    const seguridad: ActionOption[] = [];
    const recuperacion: ActionOption[] = [];
    const restricciones: ActionOption[] = [];

    if (u.estado === 'activo') {
      seguridad.push(ACTION_CATALOG['revocar-sesiones']);
    }
    if (u.estado === 'bloqueado' || u.estado === 'suspendido') {
      seguridad.push(ACTION_CATALOG['desbloquear']);
    }

    const tieneCorreoLocal = u.estado === 'activo' && Boolean(u.email) && u.authenticationMode !== 'external';
    if (tieneCorreoLocal && !u.emailVerifiedAt) {
      recuperacion.push(ACTION_CATALOG['reenviar-verificacion']);
    }
    if (tieneCorreoLocal) {
      recuperacion.push(ACTION_CATALOG['recuperar-password']);
    }

    if (u.estado !== 'bloqueado') {
      restricciones.push(ACTION_CATALOG['bloquear']);
    }
    if (u.estado !== 'suspendido') {
      restricciones.push(ACTION_CATALOG['suspender']);
    }
    restricciones.push(ACTION_CATALOG['banear']);

    return { seguridad, recuperacion, restricciones };
  });

  ngOnInit() {
    void this.listarUsuarios();
  }

  async listarUsuarios(page = 1) {
    if (this.cargando()) return;
    this.cargando.set(true);
    this.error.set('');
    try {
      this.usuarios.set(
        await firstValueFrom(
          this.service.listarUsuarios({
            q: this.q,
            rol: this.rol,
            estado: this.estado,
            verificado: this.verificado,
            page,
            limit: 20,
          }),
        ),
      );
    } catch (e) {
      this.error.set(this.errorMessage(e));
    } finally {
      this.cargando.set(false);
    }
  }

  limpiarFiltros() {
    this.q = '';
    this.rol = '';
    this.estado = '';
    this.verificado = '';
    void this.listarUsuarios(1);
  }

  async abrirFicha(id: string) {
    if (this.cargando() || this.cargandoFicha() || this.ejecutandoAccion()) return;
    this.cargandoFicha.set(true);
    this.error.set('');
    this.mensaje.set('');
    this.modalError.set('');
    this.motivo = '';
    this.hasta = '';
    this.confirmar = false;
    this.modalAbierto.set(false);
    try {
      const [u, h] = await Promise.all([
        firstValueFrom(this.service.detalle(id)),
        firstValueFrom(this.service.historial(id)),
      ]);
      this.seleccion.set(u);
      this.historial.set(h);
      this.accion = u.estado === 'activo' ? 'bloquear' : 'desbloquear';
      afterNextRender(() => this.showNativeDialog(this.drawerRef()?.nativeElement), { injector: this.injector });
    } catch (e) {
      this.error.set(this.errorMessage(e));
    } finally {
      this.cargandoFicha.set(false);
    }
  }

  cerrarFicha() {
    if (this.ejecutandoAccion()) return;
    this.cerrarConfirmacion();
    this.closeNativeDialog(this.drawerRef()?.nativeElement);
    this.seleccion.set(null);
  }

  onDrawerCancel(event: Event) {
    event.preventDefault();
    this.cerrarFicha();
  }

  onDrawerBackdropClick(event: MouseEvent) {
    const dialog = this.drawerRef()?.nativeElement;
    if (!dialog || event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (!inside) this.cerrarFicha();
  }

  abrirConfirmacion(action: AdminAction) {
    const u = this.seleccion();
    if (!u || u.protegida || u.estado === 'baneado' || u.estado === 'baja' || this.ejecutandoAccion()) return;
    this.accion = action;
    this.motivo = '';
    this.hasta = '';
    this.confirmar = false;
    this.modalError.set('');
    this.modalAbierto.set(true);
    afterNextRender(() => this.showNativeDialog(this.confirmRef()?.nativeElement), { injector: this.injector });
  }

  cerrarConfirmacion() {
    this.closeNativeDialog(this.confirmRef()?.nativeElement);
    this.modalAbierto.set(false);
    this.modalError.set('');
  }

  onConfirmCancel(event: Event) {
    event.preventDefault();
    if (!this.ejecutandoAccion()) {
      this.cerrarConfirmacion();
    }
  }

  aplicarPresetSuspension(horas: number) {
    const target = new Date(Date.now() + horas * 3600000);
    const pad = (n: number) => String(n).padStart(2, '0');
    this.hasta = `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
  }

  async paginaHistorial(page: number) {
    const id = this.seleccion()?._id;
    if (!id || this.cargandoFicha()) return;
    this.cargandoFicha.set(true);
    this.error.set('');
    try {
      this.historial.set(await firstValueFrom(this.service.historial(id, page)));
    } catch (e) {
      this.error.set(this.errorMessage(e));
    } finally {
      this.cargandoFicha.set(false);
    }
  }

  async ejecutar() {
    const u = this.seleccion();
    if (!u || u.protegida || this.cargando() || this.ejecutandoAccion()) return;
    this.error.set('');
    this.modalError.set('');
    this.mensaje.set('');
    if (this.motivo.trim().length < 5 || !this.confirmar) {
      const msg = 'Indica el motivo (mínimo 5 caracteres) y confirma la acción.';
      this.error.set(msg);
      this.modalError.set(msg);
      return;
    }
    const until = this.accion === 'suspender' ? new Date(this.hasta) : null;
    if (until && (!Number.isFinite(+until) || +until <= Date.now())) {
      const msg = 'Indica un vencimiento futuro.';
      this.error.set(msg);
      this.modalError.set(msg);
      return;
    }
    this.ejecutandoAccion.set(true);
    try {
      const result = await firstValueFrom(
        this.service.accion(u._id, this.accion, this.motivo, until?.toISOString()),
      );
      this.seleccion.set(result.usuario);
      this.motivo = '';
      this.hasta = '';
      this.confirmar = false;
      this.cerrarConfirmacion();

      const messages: Record<string, string> = {
        aplicado: 'Acción aplicada.',
        aceptado: 'Correo aceptado por el proveedor. La entrega al buzón no está confirmada.',
        omitido: 'Correo omitido por las reglas de cuenta o límites de envío.',
        fallido: 'El proveedor rechazó el correo o su configuración no permite enviarlo.',
        desconocido:
          'Resultado de correo desconocido. Consulta el historial; no repitas automáticamente.',
        simulado: 'Correo registrado en la bandeja DEV; no se realizó un envío real.',
      };
      this.mensaje.set(messages[result.resultado] || result.resultado);
      this.historial.set(await firstValueFrom(this.service.historial(u._id)));
      const page = this.usuarios().page;
      this.usuarios.set(
        await firstValueFrom(
          this.service.listarUsuarios({
            q: this.q,
            rol: this.rol,
            estado: this.estado,
            verificado: this.verificado,
            page,
            limit: 20,
          }),
        ),
      );
    } catch (e) {
      const msg = this.errorMessage(e);
      this.error.set(msg);
      this.modalError.set(msg);
    } finally {
      this.ejecutandoAccion.set(false);
    }
  }

  formatRol(rol: string): string {
    const map: Record<string, string> = {
      cliente: 'Comprador',
      vendedor: 'Vendedor',
      admin: 'Administrador',
    };
    return map[rol] || rol;
  }

  formatEstado(estado: string): string {
    const map: Record<string, string> = {
      activo: 'Activo',
      bloqueado: 'Bloqueado',
      suspendido: 'Suspendido',
      baneado: 'Baneado',
      baja: 'Baja histórica',
    };
    return map[estado] || estado;
  }

  formatAccion(accion: string): string {
    const map: Record<string, string> = {
      bloquear: 'Bloqueo de acceso',
      desbloquear: 'Desbloqueo de acceso',
      suspender: 'Suspensión temporal',
      banear: 'Baneo permanente',
      'revocar-sesiones': 'Revocación de sesiones',
      'reenviar-verificacion': 'Reenvío de verificación',
      'recuperar-password': 'Enlace de recuperación',
      'suspension-vencida': 'Vencimiento de suspensión',
    };
    return map[accion] || accion;
  }

  formatResultado(resultado: string): string {
    const map: Record<string, string> = {
      aplicado: 'Aplicado',
      aceptado: 'Aceptado',
      simulado: 'Simulado (DEV)',
      omitido: 'Omitido',
      fallido: 'Fallido',
      desconocido: 'Desconocido',
      pendiente: 'Pendiente',
    };
    return map[resultado] || resultado;
  }

  iniciales(nombre: string): string {
    const parts = (nombre || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  private showNativeDialog(dialog?: HTMLDialogElement) {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  private closeNativeDialog(dialog?: HTMLDialogElement) {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }

  private errorMessage(e: unknown): string {
    return (
      (e as { error?: { mensaje?: string } })?.error?.mensaje ||
      'No se pudo confirmar la operación. Consulta el historial antes de reintentar.'
    );
  }

  cerrarSesion() {
    this.auth.logout();
  }
}
