import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  OnDestroy,
  OnInit,
  Output,
  inject,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { ProductoService } from '../../services/producto.service';

@Component({
  selector: 'mio-buscador-articulos',
  templateUrl: './buscador-articulos.html',
  styleUrl: './buscador-articulos.css',
})
export class BuscadorArticulos implements OnInit, OnDestroy {
  @Output() seleccionado = new EventEmitter<any>();
  private api = inject(ProductoService);
  private cdr = inject(ChangeDetectorRef);
  texto = '';
  categoria = '';
  categorias: string[] = [];
  cargandoCategorias = false;
  errorCategorias = '';
  private categoriasPeticion?: Subscription;
  private paginaSolicitada = 1;
  articulos: any[] = [];
  pagina = 0;
  hayMas = false;
  cargando = false;
  error = '';
  activo = -1;
  abierto = true;
  private version = 0;
  private peticion?: Subscription;
  private espera?: ReturnType<typeof setTimeout>;

  ngOnInit() {
    this.cargarCategorias();
    this.buscar('', false);
  }
  ngOnDestroy() {
    this.categoriasPeticion?.unsubscribe();
    this.version++;
    clearTimeout(this.espera);
    this.peticion?.unsubscribe();
  }

  buscar(texto: string, debounce = true) {
    this.texto = texto;
    this.version++;
    clearTimeout(this.espera);
    this.peticion?.unsubscribe();
    this.articulos = [];
    this.pagina = 0;
    this.paginaSolicitada = 1;
    this.hayMas = false;
    this.activo = -1;
    this.error = '';
    this.abierto = true;
    this.cargando = true;
    if (debounce) this.espera = setTimeout(() => this.cargarPagina(), 300);
    else this.cargarPagina();
  }

  cargarPagina(pagina = this.paginaSolicitada) {
    const version = ++this.version;
    this.peticion?.unsubscribe();
    this.paginaSolicitada = pagina;
    this.articulos = [];
    this.activo = -1;
    this.cargando = true;
    this.error = '';
    this.peticion = this.api.buscarDisponibles(this.texto, pagina, this.categoria).subscribe({
      next: (respuesta) => {
        if (version !== this.version) return;
        this.articulos = respuesta.articulos;
        this.pagina = respuesta.pagina;
        this.hayMas = respuesta.hayMas;
        this.cargando = false;
        this.cdr.markForCheck();
      },
      error: () => {
        if (version !== this.version) return;
        this.error = 'No se pudieron buscar los artículos. Intenta de nuevo.';
        this.cargando = false;
        this.cdr.markForCheck();
      },
    });
  }

  cambiarPagina(desplazamiento: -1 | 1) {
    if (this.cargando || this.error || (desplazamiento < 0 ? this.pagina <= 1 : !this.hayMas))
      return;
    this.cargarPagina(this.pagina + desplazamiento);
  }

  cambiarCategoria(categoria: string) {
    this.categoria = categoria;
    this.buscar(this.texto, false);
  }

  cargarCategorias() {
    if (this.cargandoCategorias) return;
    this.cargandoCategorias = true;
    this.errorCategorias = '';
    this.categoriasPeticion = this.api.categoriasDisponibles().subscribe({
      next: (respuesta) => {
        this.categorias = respuesta.categorias;
        this.cargandoCategorias = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.errorCategorias = 'No se pudieron cargar las categorías.';
        this.cargandoCategorias = false;
        this.cdr.markForCheck();
      },
    });
  }

  teclado(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      this.abierto = false;
      this.activo = -1;
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.abierto = true;
      const n = this.articulos.length;
      this.activo = n
        ? this.activo < 0
          ? event.key === 'ArrowDown'
            ? 0
            : n - 1
          : (this.activo + (event.key === 'ArrowDown' ? 1 : n - 1)) % n
        : -1;
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (this.abierto && this.activo >= 0) this.seleccionado.emit(this.articulos[this.activo]);
    }
  }

  monto(precio: number) {
    return precio.toLocaleString('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
