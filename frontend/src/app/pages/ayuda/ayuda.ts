import { PwaService } from '../../services/pwa.service';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { StatusBadgeComponent } from '../../shared/ui/status-badge/status-badge';
import { FaqLista } from '../../shared/ayuda/faq-lista';
import { AuthService } from '../../services/auth.service';
import { GuiaBienvenidaService, RolGuia } from '../../shared/guia-bienvenida/guia-bienvenida.service';
import {
  ARTICULOS_AYUDA, CATEGORIAS_AYUDA, CategoriaAyuda, buscarArticulos, buscarPreguntas,
} from '../../shared/ayuda/contenido-ayuda';

@Component({
  selector: 'app-ayuda',
  imports: [RouterLink, FormsModule, StatusBadgeComponent, FaqLista],
  templateUrl: './ayuda.html',
  styleUrl: './ayuda.css',
})
export class Ayuda {
  readonly pwa = inject(PwaService);
  private readonly auth = inject(AuthService);
  private readonly guia = inject(GuiaBienvenidaService);

  readonly categorias = CATEGORIAS_AYUDA;
  readonly consulta = signal('');
  readonly categoria = signal<CategoriaAyuda | ''>('');
  readonly articulos = computed(() => buscarArticulos(this.consulta(), this.categoria()));
  readonly preguntas = computed(() => buscarPreguntas(this.consulta(), this.categoria()));
  readonly sinResultados = computed(() => !this.articulos().length && !this.preguntas().length);
  readonly total = ARTICULOS_AYUDA.length;

  rolGuiaUsuario(): RolGuia | null {
    const rol = this.auth.getUsuario()?.rol;
    return rol === 'vendedor' || rol === 'cliente' ? rol : null;
  }

  abrirGuia(rol: RolGuia) {
    this.guia.abrir(rol);
  }

  elegirCategoria(id: CategoriaAyuda | '') { this.categoria.set(this.categoria() === id ? '' : id); }
  limpiar() { this.consulta.set(''); this.categoria.set(''); }
  etiquetaAudiencia(a: string) { return a === 'vendedor' ? 'Vendedores' : a === 'comprador' ? 'Compradores' : 'Todos'; }
}
