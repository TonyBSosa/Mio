import { Component, ChangeDetectorRef, DestroyRef, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DeseosService } from '../../services/deseos.service';
import { PaginationComponent } from '../ui/pagination/pagination';
@Component({
  selector: 'mio-deseos-comprador',
  imports: [RouterLink, PaginationComponent],
  template: `<section aria-label="Mi lista de deseos">
    <p>Artículos guardados de todas las tiendas. Guardarlos no reserva inventario.</p>
    @if (error) { <p role="alert">{{ error }}</p><button type="button" (click)="cargar(pagina)">Reintentar</button> }
    @if (cargando) { <p role="status">Cargando tu lista de deseos…</p> }
    @else if (!error && !articulos.length) { <p>Todavía no tenés artículos en tu lista de deseos.</p> }
    @for (a of articulos; track a._id) {
      <article class="op-card">
        <strong>{{ a.nombre }}</strong><span> {{ a.codigo }}</span>
        <p>Tienda: {{ a.tienda }}</p>
        @if (a.vendedorId) { <a [routerLink]="['/catalogo', a.vendedorId]">Ver en la tienda</a> }
        @if (a.productoId) { <button type="button" [disabled]="cargando || quitando" (click)="quitar(a.productoId)">Quitar de mi lista</button> }
      </article>
    }
    <mio-pagination [totalItems]="total" [page]="pagina" [pageSize]="10" [opcionesTamano]="[10]" itemLabel="artículos" (pageChange)="cargar($event)" />
  </section>`,
})
export class DeseosComprador implements OnInit {
  private api = inject(DeseosService);
  private cdr = inject(ChangeDetectorRef);
  private destroy = inject(DestroyRef);
  articulos: any[] = [];
  total = 0;
  pagina = 1;
  cargando = false;
  quitando = false;
  error = '';
  ngOnInit() { this.cargar(); }
  cargar(pagina = 1) {
    if (this.cargando) return;
    this.cargando = true; this.error = ''; this.pagina = pagina;
    this.api.perfil(pagina).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: r => { this.articulos = r.articulos; this.total = r.total; this.cargando = false; this.cdr.markForCheck(); },
      error: () => { this.cargando = false; this.error = 'No se pudo cargar tu lista de deseos'; this.cdr.markForCheck(); },
    });
  }
  quitar(id: string) {
    if (this.quitando || this.cargando) return;
    this.quitando = true;
    this.api.quitar(id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => { this.quitando = false; this.cargar(this.articulos.length === 1 ? Math.max(1, this.pagina - 1) : this.pagina); },
      error: () => { this.quitando = false; this.error = 'No se pudo quitar el artículo'; this.cdr.markForCheck(); },
    });
  }
}
