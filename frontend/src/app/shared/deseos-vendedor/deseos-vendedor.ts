import { Component, ChangeDetectorRef, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DeseosService } from '../../services/deseos.service';
import { PaginationComponent } from '../ui/pagination/pagination';
@Component({
  selector: 'mio-deseos-vendedor',
  imports: [PaginationComponent],
  template: `<section aria-label="Artículos en listas de deseos">
    <h3>Artículos agregados a listas de deseos</h3>
    <p>Interés de compradores; guardar un artículo no lo reserva.</p>
    @if (error) {
      <p role="alert">{{ error }}</p>
      <button type="button" class="btn-secondary" (click)="cargar(pagina)">Reintentar</button>
    }
    @if (cargando) {
      <p role="status">Cargando listas de deseos…</p>
    } @else if (!error && !articulos.length) {
      <p>Todavía no hay artículos guardados por compradores.</p>
    }
    @for (a of articulos; track a._id) {
      <article class="op-card">
        <strong>{{ a.nombre }}</strong
        ><span> · {{ a.codigo }}</span>
        <p>
          {{ a.personas }} {{ a.personas === 1 ? 'persona lo guardó' : 'personas lo guardaron' }}
        </p>
        <ul aria-label="Compradores que guardaron el artículo">
          @for (nombre of a.compradores; track $index) { <li>{{ nombre }}</li> }
        </ul>
        @if (a.personas > (a.compradores?.length || 0)) {
          <p>{{ a.personas - (a.compradores?.length || 0) }} más o sin nombre disponible.</p>
        }
      </article>
    }
    <mio-pagination
      [totalItems]="total"
      [page]="pagina"
      [pageSize]="10"
      [opcionesTamano]="[10]"
      itemLabel="artículos"
      (pageChange)="cargar($event)"
    />
  </section>`,
})
export class DeseosVendedor implements OnInit {
  private api = inject(DeseosService);
  private cdr = inject(ChangeDetectorRef);
  private destroy = inject(DestroyRef);
  articulos: any[] = [];
  total = 0;
  pagina = 1;
  cargando = false;
  error = '';
  ngOnInit() {
    this.cargar();
  }
  cargar(pagina = 1) {
    if (this.cargando) return;
    this.cargando = true;
    this.error = '';
    this.pagina = pagina;
    this.api
      .vendedor(pagina)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          this.articulos = r.articulos;
          this.total = r.total;
          this.cargando = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.cargando = false;
          this.error = 'No se pudieron cargar los artículos deseados';
          this.cdr.markForCheck();
        },
      });
  }
}
