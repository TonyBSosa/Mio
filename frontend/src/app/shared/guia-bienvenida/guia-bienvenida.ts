import { ChangeDetectorRef, Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

export interface PasoGuia { id: string; titulo: string; ruta: string; tutorial: string }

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
 * Guía de primeros pasos. Solo usa funciones existentes; el avance se guarda en este
 * navegador (localStorage) y no se envía al servidor.
 */
@Component({
  selector: 'mio-guia-bienvenida',
  imports: [RouterLink],
  template: `
    @if (oculta()) {
      <button type="button" class="btn-ghost btn-small guia-reabrir" (click)="alternar(false)">Mostrar guía de primeros pasos</button>
    } @else {
      <section class="guia" [attr.aria-labelledby]="'guia-t-' + rol">
        <header class="guia__head">
          <div>
            <h2 [id]="'guia-t-' + rol">Primeros pasos en MIO</h2>
            <p>{{ hechos() }} de {{ pasos.length }} completados · el avance se guarda solo en este dispositivo.</p>
          </div>
          <button type="button" class="btn-ghost btn-small" (click)="alternar(true)">Ocultar guía</button>
        </header>
        <div class="guia__bar" role="progressbar" [attr.aria-valuenow]="hechos()" aria-valuemin="0" [attr.aria-valuemax]="pasos.length" aria-label="Progreso de la guía"><span [style.inline-size.%]="(hechos() / pasos.length) * 100"></span></div>
        <ul class="guia__list">
          @for (p of pasos; track p.id) {
            <li [class.guia__item--ok]="marcado(p.id)">
              <label class="guia__check"><input type="checkbox" [checked]="marcado(p.id)" (change)="marcar(p.id, $any($event.target).checked)" /><span>{{ p.titulo }}</span></label>
              <span class="guia__links"><a [routerLink]="p.ruta">Ir</a><a [routerLink]="['/ayuda', p.tutorial]">Ver tutorial</a></span>
            </li>
          }
        </ul>
      </section>
    }
  `,
  styles: [`
    :host { display: block; }
    .guia { display: grid; gap: var(--space-3); padding: var(--space-4); border-radius: var(--radius-lg); background: var(--surface); border: 1px solid var(--brand-border); border-inline-start: 4px solid var(--brand); box-shadow: var(--shadow-xs); }
    .guia__head { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: var(--space-3); }
    .guia h2 { margin: 0; font-size: var(--text-md); }
    .guia p { margin: 2px 0 0; font-size: var(--text-xs); color: var(--muted); }
    .guia__bar { block-size: 6px; border-radius: 99px; background: var(--surface-subtle); overflow: hidden; }
    .guia__bar span { display: block; block-size: 100%; background: var(--brand); transition: inline-size 240ms var(--ease-out); }
    .guia__list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-2); }
    .guia__list li { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--space-2) var(--space-4); padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); background: var(--canvas); }
    .guia__item--ok .guia__check span { color: var(--muted); text-decoration: line-through; }
    .guia__check { display: inline-flex; align-items: center; gap: var(--space-3); min-block-size: 44px; flex: 1 1 260px; cursor: pointer; font-size: var(--text-sm); font-weight: 600; }
    .guia__check input { inline-size: 20px; block-size: 20px; accent-color: var(--brand); flex: none; }
    .guia__links { display: inline-flex; gap: var(--space-4); }
    .guia__links a { min-block-size: 44px; display: inline-flex; align-items: center; color: var(--brand); font-weight: 700; font-size: var(--text-xs); }
    .guia-reabrir { justify-self: start; }
  `],
})
export class GuiaBienvenida implements OnInit {
  @Input({ required: true }) rol: 'vendedor' | 'cliente' = 'vendedor';
  private readonly auth = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly oculta = signal(false);
  private readonly hechosIds = signal<string[]>([]);

  get pasos(): readonly PasoGuia[] { return this.rol === 'vendedor' ? PASOS_VENDEDOR : PASOS_CLIENTE; }
  private get clave() { return `mio.guia.${this.rol}.${this.auth.getUsuario()?._id ?? 'local'}.v1`; }
  readonly hechos = computed(() => this.pasos.filter((p) => this.hechosIds().includes(p.id)).length);
  marcado(id: string) { return this.hechosIds().includes(id); }

  ngOnInit() {
    try {
      const guardado = JSON.parse(localStorage.getItem(this.clave) ?? '{}');
      this.hechosIds.set(Array.isArray(guardado.hechos) ? guardado.hechos : []);
      this.oculta.set(guardado.oculta === true);
    } catch { /* almacenamiento no disponible: la guía funciona sin persistencia */ }
  }
  marcar(id: string, valor: boolean) {
    this.hechosIds.set(valor ? [...new Set([...this.hechosIds(), id])] : this.hechosIds().filter((x) => x !== id));
    this.guardar();
    this.cdr.markForCheck();
  }
  alternar(ocultar: boolean) { this.oculta.set(ocultar); this.guardar(); this.cdr.markForCheck(); }
  private guardar() {
    try { localStorage.setItem(this.clave, JSON.stringify({ hechos: this.hechosIds(), oculta: this.oculta() })); } catch { /* sin persistencia */ }
  }
}
