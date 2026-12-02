import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';
import { RouterModule } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { StatusBadgeComponent } from '../../shared/ui/status-badge/status-badge';
import { FaqLista } from '../../shared/ayuda/faq-lista';
import { EstadoFuncion, PREGUNTAS_FRECUENTES } from '../../shared/ayuda/contenido-ayuda';

export interface Funcionalidad { titulo: string; detalle: string; estado: EstadoFuncion; icono: string }

const ICONO_CATALOGO = 'M10 2.25 17 6v8l-7 3.75L3 14V6l7-3.75Z M3 6l7 3.75L17 6M10 9.75v8';
const ICONO_TIENDA = 'M3 7.5 4.5 3.5h11L17 7.5a2.5 2.5 0 0 1-4.5 1.5 2.5 2.5 0 0 1-5 0A2.5 2.5 0 0 1 3 7.5Z M4.5 9.8v6.7h11V9.8';
const ICONO_PEDIDO = 'M5 3.5h10A1.5 1.5 0 0 1 16.5 5v11.5l-2.5-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2.5 1.5V5A1.5 1.5 0 0 1 5 3.5Z M7 8h6M7 11.5h4';
const ICONO_GRAFICO = 'M3.5 16.5h13M6 13.5V9.5M10 13.5V5.5M14 13.5v-6';
const ICONO_LIVE = 'M10 7.75a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5Z M6.2 6.2a5.4 5.4 0 0 0 0 7.6M13.8 6.2a5.4 5.4 0 0 1 0 7.6';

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

  readonly preguntas = PREGUNTAS_FRECUENTES.filter((p) => p.destacada);

  readonly paraVendedores: readonly Funcionalidad[] = [
    { estado: 'operativa', titulo: 'Catálogo de piezas', detalle: 'Registra cada producto con código, precio y estado: disponible, apartado o inactivo.', icono: ICONO_CATALOGO },
    { estado: 'operativa', titulo: 'Vitrina pública con enlace y QR', detalle: 'Comparte tu tienda por WhatsApp, redes o con un código QR.', icono: ICONO_TIENDA },
    { estado: 'operativa', titulo: 'Apartados y pedidos en un solo lugar', detalle: 'Ve lo reservado, lo pendiente de cobro y lo entregado sin duplicar importes.', icono: ICONO_PEDIDO },
    { estado: 'operativa', titulo: 'Cobros y entregas coordinados', detalle: 'Registra pagos recibidos fuera de MIO, revisa comprobantes y programa la entrega.', icono: ICONO_GRAFICO },
    { estado: 'experimental', titulo: 'Cabina Live', detalle: 'Ensaya el registro de solicitudes durante una transmisión. Hoy es un ensayo controlado, sin captura real de TikTok.', icono: ICONO_LIVE },
  ];
  readonly paraCompradores: readonly Funcionalidad[] = [
    { estado: 'operativa', titulo: 'Explora tiendas y vitrinas', detalle: 'Busca una tienda o abre el enlace que te compartieron. Ver vitrinas no requiere cuenta.', icono: ICONO_TIENDA },
    { estado: 'operativa', titulo: 'Disponibilidad clara', detalle: 'Cada pieza indica si está Disponible, Apartada o Vendida.', icono: ICONO_CATALOGO },
    { estado: 'operativa', titulo: 'Solicita tu apartado', detalle: 'Pide la pieza que te gusta y la tienda confirma su disponibilidad.', icono: ICONO_PEDIDO },
    { estado: 'operativa', titulo: 'Mi bolsa y mis compras', detalle: 'Todo agrupado por tienda: reservas, pendientes de pago e historial, con comprobantes.', icono: ICONO_GRAFICO },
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

  ngOnInit(): void {
    if (this.auth.estaAutenticado()) this.auth.redirigirPorRol();
  }

  ngAfterViewInit(): void {
    const els = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('[data-reveal]'));
    const reducido = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducido || typeof IntersectionObserver === 'undefined') { els.forEach((e) => e.classList.add('is-visible')); return; }
    this.observer = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-visible'); this.observer?.unobserve(e.target); }
    }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });
    els.forEach((e) => { e.classList.add('reveal-ready'); this.observer?.observe(e); });
  }

  ngOnDestroy(): void { this.observer?.disconnect(); }
}
