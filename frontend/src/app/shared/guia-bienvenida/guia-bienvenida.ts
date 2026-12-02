import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ModalComponent } from '../ui/modal/modal';
import { GuiaBienvenidaService } from './guia-bienvenida.service';

export type { PasoGuia, RolGuia } from './guia-bienvenida.service';

/**
 * Guía modal «Primeros pasos en MIO». Reutiliza `mio-modal` y persiste avance y
 * preferencia «No volver a mostrar» localmente por usuario y rol.
 */
@Component({
  selector: 'mio-guia-bienvenida',
  imports: [RouterLink, ModalComponent],
  template: `
    @if (guia.abierta()) {
      <mio-modal
        [open]="true"
        title="Primeros pasos en MIO"
        [subtitle]="subtitulo()"
        size="md"
        (closed)="guia.cerrar()"
      >
      <div class="guia">
        <div
          class="guia__bar"
          role="progressbar"
          [attr.aria-valuenow]="guia.hechos()"
          aria-valuemin="0"
          [attr.aria-valuemax]="guia.pasos().length"
          aria-label="Progreso de la guía"
        >
          <span [style.inline-size.%]="progresoPorcentaje()"></span>
        </div>

        <ul class="guia__list">
          @for (p of guia.pasos(); track p.id) {
            <li [class.guia__item--ok]="guia.marcado(p.id)">
              <label class="guia__check">
                <input
                  type="checkbox"
                  [checked]="guia.marcado(p.id)"
                  (change)="guia.marcar(p.id, $any($event.target).checked)"
                />
                <span>{{ p.titulo }}</span>
              </label>
              <span class="guia__links">
                <a [routerLink]="p.ruta" (click)="guia.cerrar()">Ir</a>
                <a [routerLink]="['/ayuda', p.tutorial]" (click)="guia.cerrar()">Ver tutorial</a>
              </span>
            </li>
          }
        </ul>

        <section class="guia__videos" aria-labelledby="guia-videos-t">
          <div class="guia__videos-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="5" width="14" height="14" rx="2.5" />
              <path d="m17 10 4-2.5v9L17 14" />
            </svg>
          </div>
          <div class="guia__videos-copy">
            <div class="guia__videos-head">
              <h3 id="guia-videos-t">Video tutoriales</h3>
              <span class="guia__videos-tag">Próximamente</span>
            </div>
            <p>
              Espacio reservado para futuras cápsulas en video. Mientras tanto, puedes consultar los
              tutoriales escritos en cada paso o en el Centro de ayuda.
            </p>
          </div>
        </section>

        <footer class="guia__footer">
          @if (!guia.noVolverAMostrar()) {
            <button type="button" class="btn-ghost btn-small" (click)="guia.noMostrarMas()">
              No volver a mostrar
            </button>
          } @else {
            <button type="button" class="btn-ghost btn-small" (click)="guia.restaurarEnCabecera()">
              Mostrar acceso en cabecera
            </button>
          }
          <button type="button" class="btn-secondary btn-small" (click)="guia.cerrar()">
            Cerrar
          </button>
        </footer>
      </div>
      </mio-modal>
    }
  `,
  styles: [`
    :host { display: contents; }
    .guia { display: grid; gap: var(--space-4); }
    .guia__bar {
      block-size: 6px;
      border-radius: 99px;
      background: var(--surface-subtle);
      overflow: hidden;
    }
    .guia__bar span {
      display: block;
      block-size: 100%;
      background: var(--brand);
      transition: inline-size 240ms var(--ease-out);
    }
    .guia__list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--space-2);
    }
    .guia__list li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-4);
      padding: var(--space-2) var(--space-3);
      border-radius: var(--radius-sm);
      background: var(--canvas);
      border: 1px solid var(--border);
    }
    .guia__item--ok .guia__check span {
      color: var(--muted);
      text-decoration: line-through;
    }
    .guia__check {
      display: inline-flex;
      align-items: center;
      gap: var(--space-3);
      min-block-size: 44px;
      flex: 1 1 260px;
      cursor: pointer;
      font-size: var(--text-sm);
      font-weight: 600;
    }
    .guia__check input {
      inline-size: 20px;
      block-size: 20px;
      accent-color: var(--brand);
      flex: none;
    }
    .guia__links {
      display: inline-flex;
      gap: var(--space-4);
    }
    .guia__links a {
      min-block-size: 44px;
      display: inline-flex;
      align-items: center;
      color: var(--brand);
      font-weight: 700;
      font-size: var(--text-xs);
    }
    .guia__videos {
      display: flex;
      align-items: flex-start;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-md);
      border: 1px dashed var(--border-strong);
      background: var(--canvas);
    }
    .guia__videos-icon {
      inline-size: 36px;
      block-size: 36px;
      border-radius: var(--radius-sm);
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--muted);
      display: grid;
      place-items: center;
      flex: none;
    }
    .guia__videos-copy { display: grid; gap: 4px; min-inline-size: 0; }
    .guia__videos-head {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .guia__videos-head h3 {
      margin: 0;
      font-size: var(--text-sm);
      font-weight: 700;
      color: var(--ink);
    }
    .guia__videos-tag {
      padding: 2px 8px;
      border-radius: var(--radius-pill);
      background: var(--surface-subtle);
      color: var(--ink-secondary);
      font-size: 11px;
      font-weight: 650;
    }
    .guia__videos-copy p {
      margin: 0;
      font-size: var(--text-xs);
      color: var(--muted);
      line-height: 1.45;
    }
    .guia__footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: var(--space-2);
      padding-block-start: var(--space-3);
      border-block-start: 1px solid var(--border);
    }
    .guia__footer button {
      min-block-size: 44px;
    }
    @media (max-width: 640px) {
      .guia__footer {
        flex-direction: column-reverse;
        align-items: stretch;
      }
      .guia__footer button {
        inline-size: 100%;
      }
    }
  `],
})
export class GuiaBienvenida {
  readonly guia = inject(GuiaBienvenidaService);

  readonly subtitulo = computed(
    () =>
      `${this.guia.hechos()} de ${this.guia.pasos().length} completados · el avance se guarda solo en este dispositivo.`,
  );

  readonly progresoPorcentaje = computed(() => {
    const total = this.guia.pasos().length;
    return total ? (this.guia.hechos() / total) * 100 : 0;
  });
}
