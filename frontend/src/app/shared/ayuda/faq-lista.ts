import { Component, ElementRef, Input, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PreguntaFrecuente } from './contenido-ayuda';

/**
 * Acordeón accesible de preguntas frecuentes:
 * - Botón nativo con `aria-expanded` y `aria-controls`.
 * - Solo una pregunta abierta a la vez.
 * - Navegación con teclado (ArrowDown, ArrowUp, Home, End).
 */
@Component({
  selector: 'mio-faq-lista',
  imports: [RouterLink],
  template: `
    <div class="faq" [class.faq--cols]="columnas === 2">
      @for (p of items; track p.id; let i = $index) {
        <div class="faq__item" [class.faq__item--open]="abiertaId() === p.id">
          <h3 class="faq__heading">
            <button
              type="button"
              class="seg-btn faq__trigger"
              [id]="grupo + '-btn-' + p.id"
              [attr.aria-expanded]="abiertaId() === p.id"
              [attr.aria-controls]="grupo + '-panel-' + p.id"
              (click)="alternar(p.id)"
              (keydown)="onKeydown($event, i)"
            >
              <span>{{ p.pregunta }}</span>
              <span class="faq__icon" aria-hidden="true">{{ abiertaId() === p.id ? '–' : '+' }}</span>
            </button>
          </h3>
          <div
            class="faq__panel"
            role="region"
            [id]="grupo + '-panel-' + p.id"
            [attr.aria-labelledby]="grupo + '-btn-' + p.id"
            [hidden]="abiertaId() !== p.id"
          >
            <p>{{ p.respuesta }}</p>
            @if (p.id === 'datos') {
              <p class="faq__links">
                <a routerLink="/politica-de-privacidad">Política de privacidad</a> ·
                <a routerLink="/terminos-y-condiciones">Términos y condiciones</a>
              </p>
            } @else if (p.id === 'soporte') {
              <p class="faq__links"><a routerLink="/ayuda">Ir al Centro de ayuda</a></p>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .faq { display: grid; gap: var(--space-3); align-items: start; }
    .faq--cols { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .faq__item { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); transition: border-color 140ms var(--ease-out), box-shadow 140ms var(--ease-out); }
    .faq__item--open { border-color: var(--brand-border); box-shadow: var(--shadow-xs); }
    .faq__heading { margin: 0; font-size: var(--text-base); }
    .faq__trigger { inline-size: 100%; min-block-size: 52px; padding: var(--space-3) var(--space-4); border: 0; border-radius: var(--radius-md); background: transparent; color: var(--ink); font-weight: 650; font-size: var(--text-base); text-align: start; display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); cursor: pointer; }
    .faq__trigger:hover { background: var(--surface-subtle); }
    .faq__trigger:focus-visible { outline: 2.5px solid var(--brand); outline-offset: 2px; }
    .faq__icon { flex: none; inline-size: 26px; block-size: 26px; display: grid; place-items: center; border-radius: 50%; background: var(--brand-soft); color: var(--brand); font-weight: 800; font-size: 1rem; }
    .faq__panel { padding: 0 var(--space-4) var(--space-4); }
    .faq__panel p { margin: 0; color: var(--ink-secondary); font-size: 0.9375rem; line-height: 1.6; }
    .faq__links { margin-block-start: var(--space-2) !important; }
    .faq__links a { color: var(--brand); font-weight: 700; text-decoration: underline; text-underline-offset: 0.2em; }
    @media (max-width: 860px) { .faq--cols { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class FaqLista {
  @Input({ required: true }) items: readonly PreguntaFrecuente[] = [];
  @Input() grupo = 'faq';
  @Input() columnas: 1 | 2 = 1;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly abiertaId = signal<string | null>(null);

  alternar(id: string) {
    this.abiertaId.update((actual) => (actual === id ? null : id));
  }

  onKeydown(event: KeyboardEvent, index: number) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || !this.items.length) return;
    event.preventDefault();
    let next = index;
    if (event.key === 'ArrowDown') next = (index + 1) % this.items.length;
    else if (event.key === 'ArrowUp') next = (index - 1 + this.items.length) % this.items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = this.items.length - 1;
    const id = `${this.grupo}-btn-${this.items[next].id}`;
    this.host.nativeElement.querySelector<HTMLButtonElement>(`#${CSS.escape(id)}`)?.focus();
  }
}
