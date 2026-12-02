import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { StatusBadgeComponent } from '../../shared/ui/status-badge/status-badge';
import { FaqLista } from '../../shared/ayuda/faq-lista';
import { EstadoFuncion, PREGUNTAS_FRECUENTES } from '../../shared/ayuda/contenido-ayuda';
import { SITIO_PUBLICO_CONFIG } from '../../shared/config/sitio-publico.config';

export interface Funcionalidad {
  titulo: string;
  detalle: string;
  estado: EstadoFuncion;
  icono: string;
}

export interface PiezaEjemplo {
  id: string;
  codigo: string;
  nombre: string;
  estado: 'Disponible' | 'Apartado' | 'Vendido';
  tono: 'success' | 'warning' | 'neutral';
  thumbClass: string;
  nota: string;
}

const ICONO_CATALOGO = 'M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z M4 7.5 12 12l8-4.5 M12 12v9';
const ICONO_TIENDA = 'M3 9l1.8-5h14.4L21 9a3 3 0 0 1-5.4 1.8 3 3 0 0 1-5.2 0A3 3 0 0 1 3 9Z M5 11.8V20h14v-8.2';
const ICONO_PEDIDO = 'M6 4h12a1.5 1.5 0 0 1 1.5 1.5v15l-2.5-1.5-2.5 1.5-2.5-1.5-2.5 1.5-2.5-1.5L4.5 20.5v-15A1.5 1.5 0 0 1 6 4Z M8.5 9.5h7 M8.5 13.5h5';
const ICONO_COBRO_ENTREGA = 'M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z M4 9.5h16 M8.5 14l2 2 4-4';
const ICONO_BOLSA = 'M6 8h12l1 12H5L6 8Z M9 8V6a3 3 0 0 1 6 0v2';
const ICONO_DISPONIBLE = 'M9 12.2 11.2 14.4 15.5 9.8 M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z';
const ICONO_LIVE = 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z M7.2 7.2a6.8 6.8 0 0 0 0 9.6 M16.8 7.2a6.8 6.8 0 0 1 0 9.6 M4.2 4.4a10.8 10.8 0 0 0 0 15.2 M19.8 4.4a10.8 10.8 0 0 1 0 15.2';

@Component({
  selector: 'app-bienvenida',
  standalone: true,
  imports: [RouterModule, StatusBadgeComponent, FaqLista],
  templateUrl: './bienvenida.html',
  styleUrl: './bienvenida.css',
})
export class Bienvenida implements OnInit, AfterViewInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer: IntersectionObserver | null = null;

  readonly lineaConfianza = SITIO_PUBLICO_CONFIG.lineaConfianzaHero;
  readonly preguntas = PREGUNTAS_FRECUENTES.filter((p) => p.destacada);

  readonly audienciaMovil = signal<'vendedor' | 'comprador'>('vendedor');
  readonly mostrarTodasFunciones = signal(false);
  readonly piezaEjemploActiva = signal('ej-a');

  readonly piezasEjemplo: readonly PiezaEjemplo[] = [
    { id: 'ej-a', codigo: 'EJ-001', nombre: 'Pieza de ejemplo A', estado: 'Disponible', tono: 'success', thumbClass: 'demo-thumb--a', nota: 'Disponible para solicitar apartado desde la vitrina.' },
    { id: 'ej-b', codigo: 'EJ-002', nombre: 'Pieza de ejemplo B', estado: 'Apartado', tono: 'warning', thumbClass: 'demo-thumb--b', nota: 'Reservada temporalmente; vuelve a estar disponible si vence o se cancela.' },
    { id: 'ej-c', codigo: 'EJ-003', nombre: 'Pieza de ejemplo C', estado: 'Vendido', tono: 'neutral', thumbClass: 'demo-thumb--c', nota: 'Cobrada y cerrada; ya no admite nuevas solicitudes.' },
  ];

  readonly paraVendedores: readonly Funcionalidad[] = [
    { estado: 'operativa', titulo: 'Catálogo de piezas', detalle: 'Registra cada producto con código, precio y estado: disponible, apartado o inactivo.', icono: ICONO_CATALOGO },
    { estado: 'operativa', titulo: 'Vitrina pública con enlace y QR', detalle: 'Comparte tu tienda por WhatsApp, redes o con un código QR listo para imprimir.', icono: ICONO_TIENDA },
    { estado: 'operativa', titulo: 'Apartados y pedidos en un solo lugar', detalle: 'Ve lo reservado, lo pendiente de cobro y lo entregado sin duplicar importes.', icono: ICONO_PEDIDO },
    { estado: 'operativa', titulo: 'Cobros y entregas coordinados', detalle: 'Registra pagos recibidos fuera de MIO, revisa comprobantes y programa entregas.', icono: ICONO_COBRO_ENTREGA },
    { estado: 'experimental', titulo: 'Cabina Live', detalle: 'Ensaya el registro de solicitudes durante una transmisión. Hoy es un ensayo controlado, sin captura real de TikTok.', icono: ICONO_LIVE },
  ];

  readonly paraCompradores: readonly Funcionalidad[] = [
    { estado: 'operativa', titulo: 'Explora tiendas y vitrinas', detalle: 'Busca una tienda o abre el enlace que te compartieron. Ver vitrinas no requiere cuenta.', icono: ICONO_TIENDA },
    { estado: 'operativa', titulo: 'Disponibilidad clara', detalle: 'Cada pieza indica si está Disponible, Apartada o Vendida en la tienda.', icono: ICONO_DISPONIBLE },
    { estado: 'operativa', titulo: 'Solicita tu apartado', detalle: 'Pide la pieza que te interesa y la tienda confirma su disponibilidad.', icono: ICONO_PEDIDO },
    { estado: 'operativa', titulo: 'Mi bolsa y mis compras', detalle: 'Todo agrupado por tienda: reservas, pendientes de pago e historial, con comprobantes.', icono: ICONO_BOLSA },
    { estado: 'experimental', titulo: 'Comprar durante un Live', detalle: 'Comenta «Mío + código» en una transmisión. Incluye vinculación opcional con TikTok, en prueba.', icono: ICONO_LIVE },
  ];

  readonly pasosVendedor = [
    { t: 'Crea tu tienda', d: 'Regístrate, verifica tu correo y completa tu perfil público.' },
    { t: 'Registra tus productos', d: 'Agrega código, precio y detalles de cada pieza.' },
    { t: 'Comparte tu vitrina', d: 'Envía el enlace o el QR a tus compradores.' },
    { t: 'Gestiona apartados, cobros y entregas', d: 'Confirma solicitudes, registra pagos y programa entregas.' },
  ];

  readonly pasosComprador = [
    { t: 'Crea tu cuenta', d: 'Regístrate como comprador y verifica tu correo.' },
    { t: 'Explora una vitrina', d: 'Mira qué piezas están disponibles.' },
    { t: 'Solicita tu apartado', d: 'La tienda revisa y confirma tu solicitud.' },
    { t: 'Confirma y coordina', d: 'Revisa tu total en «Mis compras» y acuerda pago y entrega con la tienda.' },
  ];

  get vendedoresVisibles(): readonly Funcionalidad[] {
    return this.mostrarTodasFunciones() ? this.paraVendedores : this.paraVendedores.slice(0, 4);
  }

  get compradoresVisibles(): readonly Funcionalidad[] {
    return this.mostrarTodasFunciones() ? this.paraCompradores : this.paraCompradores.slice(0, 4);
  }

  get notaPiezaActiva(): string {
    return this.piezasEjemplo.find((p) => p.id === this.piezaEjemploActiva())?.nota ?? '';
  }

  ngOnInit(): void {
    if (this.auth.estaAutenticado()) this.auth.redirigirPorRol();
  }

  ngAfterViewInit(): void {
    const els = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('[data-reveal]'));
    const reducido =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducido || typeof IntersectionObserver === 'undefined') {
      els.forEach((e) => e.classList.add('is-visible'));
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            this.observer?.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -24px 0px' },
    );
    els.forEach((e) => {
      e.classList.add('reveal-ready');
      this.observer?.observe(e);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  seleccionarPiezaEjemplo(id: string): void {
    this.piezaEjemploActiva.set(id);
  }

  alternarFunciones(): void {
    this.mostrarTodasFunciones.update((v) => !v);
  }
}
