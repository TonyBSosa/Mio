import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { StatusBadgeComponent } from '../../shared/ui/status-badge/status-badge';
import { ARTICULOS_AYUDA } from '../../shared/ayuda/contenido-ayuda';

@Component({
  selector: 'app-ayuda-articulo',
  imports: [RouterLink, StatusBadgeComponent],
  templateUrl: './ayuda-articulo.html',
  styleUrl: './ayuda-articulo.css',
})
export class AyudaArticulo {
  private readonly slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  readonly articulo = computed(() => ARTICULOS_AYUDA.find((a) => a.slug === this.slug()) ?? null);
  readonly relacionados = computed(() => {
    const ids = this.articulo()?.relacionados ?? [];
    return ids.map((id) => ARTICULOS_AYUDA.find((a) => a.slug === id)).filter((a) => !!a);
  });
  etiquetaAudiencia(a: string) { return a === 'vendedor' ? 'Para vendedores' : a === 'comprador' ? 'Para compradores' : 'Para todos'; }
}
