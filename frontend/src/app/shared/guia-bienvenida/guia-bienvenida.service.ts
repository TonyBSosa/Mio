import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../services/auth.service';

export type RolGuia = 'vendedor' | 'cliente';

export interface PasoGuia {
  id: string;
  titulo: string;
  ruta: string;
  tutorial: string;
}

const PASOS_VENDEDOR: readonly PasoGuia[] = [
  { id: 'perfil', titulo: 'Completa tu Perfil público (nombre, WhatsApp y entregas)', ruta: '/perfil-vendedor', tutorial: 'vendedor-primeros-pasos' },
  { id: 'productos', titulo: 'Registra tus primeros productos', ruta: '/productos', tutorial: 'vendedor-productos' },
  { id: 'vitrina', titulo: 'Copia el enlace de tu vitrina y compártelo', ruta: '/perfil-vendedor', tutorial: 'vendedor-compartir-vitrina' },
  { id: 'pedidos', titulo: 'Conoce «Pedidos y apartados»', ruta: '/pedidos', tutorial: 'vendedor-pedidos-cobros' },
  { id: 'live', titulo: 'Opcional: prueba la Cabina Live (experimental)', ruta: '/lives', tutorial: 'vendedor-live-ensayo' },
];

const PASOS_CLIENTE: readonly PasoGuia[] = [
  { id: 'explorar', titulo: 'Busca una tienda o abre el enlace que te compartieron', ruta: '/cliente/inicio', tutorial: 'comprador-primeros-pasos' },
  { id: 'apartar', titulo: 'Solicita el apartado de una pieza Disponible', ruta: '/cliente/inicio', tutorial: 'comprador-apartar' },
  { id: 'compras', titulo: 'Revisa «Mi bolsa y mis compras» en la vitrina', ruta: '/cliente/inicio', tutorial: 'comprador-mis-compras' },
];

/**
 * Estado compartido y persistencia local de la guía «Primeros pasos en MIO».
 * Guarda el progreso y la preferencia «No volver a mostrar» por usuario y rol en localStorage.
 */
@Injectable({ providedIn: 'root' })
export class GuiaBienvenidaService {
  private readonly auth = inject(AuthService);

  readonly abierta = signal(false);
  readonly rolActivo = signal<RolGuia>('vendedor');
  private readonly hechosIds = signal<string[]>([]);
  readonly noVolverAMostrar = signal(false);

  readonly pasos = computed(() => (this.rolActivo() === 'vendedor' ? PASOS_VENDEDOR : PASOS_CLIENTE));
  readonly hechos = computed(() => this.pasos().filter((p) => this.hechosIds().includes(p.id)).length);

  private clavePara(rol: RolGuia): string {
    const usuario = this.auth.getUsuario();
    const userId = usuario?._id || usuario?.id || 'local';
    return `mio.guia.${rol}.${userId}.v1`;
  }

  sincronizar(rol?: RolGuia) {
    const rolObjetivo = rol ?? this.rolActivo();
    this.rolActivo.set(rolObjetivo);
    try {
      const guardado = JSON.parse(localStorage.getItem(this.clavePara(rolObjetivo)) ?? '{}');
      this.hechosIds.set(Array.isArray(guardado.hechos) ? guardado.hechos : []);
      this.noVolverAMostrar.set(guardado.noVolverAMostrar === true);
    } catch {
      this.hechosIds.set([]);
      this.noVolverAMostrar.set(false);
    }
  }

  abrir(rol?: RolGuia) {
    this.sincronizar(rol);
    this.abierta.set(true);
  }

  cerrar() {
    this.abierta.set(false);
  }

  noMostrarMas() {
    this.noVolverAMostrar.set(true);
    this.guardar();
    this.abierta.set(false);
  }

  restaurarEnCabecera(rol?: RolGuia) {
    if (rol) {
      this.sincronizar(rol);
    }
    this.noVolverAMostrar.set(false);
    this.guardar();
  }

  marcado(id: string): boolean {
    return this.hechosIds().includes(id);
  }

  marcar(id: string, valor: boolean) {
    this.hechosIds.set(
      valor ? [...new Set([...this.hechosIds(), id])] : this.hechosIds().filter((x) => x !== id),
    );
    this.guardar();
  }

  private guardar() {
    try {
      localStorage.setItem(
        this.clavePara(this.rolActivo()),
        JSON.stringify({
          hechos: this.hechosIds(),
          noVolverAMostrar: this.noVolverAMostrar(),
        }),
      );
    } catch {
      /* almacenamiento no disponible: la guía funciona sin persistencia */
    }
  }
}
