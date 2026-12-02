import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PreguntaFrecuente } from './contenido-ayuda';

/** Lista de preguntas frecuentes con `<details>` nativo (accesible por teclado, sin JS). */
@Component({
  selector: 'mio-faq-lista',
  imports: [RouterLink],
  template: `
    <div class="faq">
      @for (p of items; track p.id) {
        <details [attr.name]="grupo">
          <summary>{{ p.pregunta }}</summary>
          <p>{{ p.respuesta }}</p>
          @if (p.id === 'datos') {
            <p class="faq__links"><a routerLink="/politica-de-privacidad">Política de privacidad</a> · <a routerLink="/terminos-y-condiciones">Términos y condiciones</a></p>
          }
        </details>
      }
    </div>
  `,
  styles: [`
    .faq { display: grid; gap: var(--space-2); }
    details { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); }
    details[open] { border-color: var(--brand-border); box-shadow: var(--shadow-xs); }
    summary { list-style: none; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); min-block-size: 48px; padding: var(--space-3) var(--space-4); font-weight: 700; color: var(--ink); }
    summary::-webkit-details-marker { display: none; }
    summary::after { content: '+'; flex: none; inline-size: 24px; block-size: 24px; display: grid; place-items: center; border-radius: 50%; background: var(--brand-soft); color: var(--brand); font-weight: 800; }
    details[open] summary::after { content: '–'; }
    summary:focus-visible { outline: 2.5px solid var(--brand); outline-offset: 2px; border-radius: var(--radius-md); }
    details p { margin: 0; padding: 0 var(--space-4) var(--space-4); color: var(--ink-secondary); font-size: var(--text-sm); line-height: 1.6; max-inline-size: 70ch; }
    .faq__links { padding-block-start: 0; }
    .faq__links a { color: var(--brand); font-weight: 700; }
  `],
})
export class FaqLista {
  @Input({ required: true }) items: readonly PreguntaFrecuente[] = [];
  @Input() grupo = 'faq';
}
