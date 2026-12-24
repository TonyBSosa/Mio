import { Component, OnInit, computed, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { INFRA_SUBSECTIONS } from '../../../../services/infra.service';
import { StateViewComponent } from '../../../../shared/infra/state-view';

@Component({
  selector: 'app-subseccion-pendiente',
  standalone: true,
  imports: [StateViewComponent],
  template: `
    <section class="sub-card">
      <header class="sub-head">
        <div>
          <span class="sub-phase">Planificado en {{ meta()?.readyInPhase }}</span>
          <h3>{{ meta()?.label }}</h3>
        </div>
      </header>
      <p class="sub-summary">{{ meta()?.summary }}</p>
      <infra-state-view
        state="unavailable"
        [message]="'Esta subsección ya cuenta con ruta, autorización administrativa y contrato base. Su instrumentación se habilitará en ' + (meta()?.readyInPhase || 'un incremento posterior') + '.'"
      />
    </section>
  `,
  styles: [`
    .sub-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; }
    .sub-phase { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--brand); }
    .sub-head h3 { margin: 2px 0 0; font-size: 18px; color: var(--ink); }
    .sub-summary { margin: 0; font-size: 13.5px; color: var(--muted); }
  `],
})
export class SubseccionPendiente implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private sectionId = '';
  readonly meta = computed(() => INFRA_SUBSECTIONS.find((s) => s.id === this.sectionId));

  ngOnInit(): void {
    this.sectionId = this.route.snapshot.data['sectionId'] || '';
  }
}
