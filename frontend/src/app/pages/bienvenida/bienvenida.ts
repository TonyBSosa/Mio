import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { SITIO_PUBLICO_CONFIG } from '../../shared/config/sitio-publico.config';

export interface PiezaVitrinaDemo {
  codigo: string;
  nombre: string;
  precio: string;
  imagen: string;
  alt: string;
  reservada: boolean;
}

@Component({
  selector: 'app-bienvenida',
  imports: [RouterModule],
  templateUrl: './bienvenida.html',
  styleUrl: './bienvenida.css',
})
export class Bienvenida implements OnInit, AfterViewInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer: IntersectionObserver | null = null;

  readonly lineaConfianza = SITIO_PUBLICO_CONFIG.lineaConfianzaHero;

  readonly piezas = signal<PiezaVitrinaDemo[]>([
    {
      codigo: 'EJ-001',
      nombre: 'Blusa lino olivo',
      precio: 'L 350.00',
      imagen: '/assets/bienvenida/blusa-verde-ejemplo.jpg',
      alt: 'Blusa lino olivo de ejemplo',
      reservada: false,
    },
    {
      codigo: 'EJ-002',
      nombre: 'Bolso lona beige',
      precio: 'L 490.00',
      imagen: '/assets/bienvenida/bolso-beige-ejemplo.jpg',
      alt: 'Bolso lona beige de ejemplo',
      reservada: true,
    },
  ]);

  readonly indiceActual = signal(0);

  get piezaActual(): PiezaVitrinaDemo {
    const lista = this.piezas();
    return lista[this.indiceActual()] ?? lista[0];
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

  seleccionarPieza(indice: number): void {
    this.indiceActual.set(indice);
  }

  alternarApartado(): void {
    const idx = this.indiceActual();
    this.piezas.update((lista) =>
      lista.map((p, i) => (i === idx ? { ...p, reservada: !p.reservada } : p)),
    );
  }
}
