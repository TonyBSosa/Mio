import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, catchError, forkJoin, of } from 'rxjs';
import {
  ExplorarPublicoService,
  VendedorPublico,
  EventoPublico,
} from '../../services/explorar-publico.service';

@Component({
  selector: 'app-tiendas',
  standalone: true,
  imports: [FormsModule, RouterModule],
  // La presentación pertenece a Antigravity y se reutiliza sin copiar ni rediseñar.
  templateUrl: '../cliente/inicio-cliente/inicio-cliente.html',
  styleUrl: '../cliente/inicio-cliente/inicio-cliente.css',
})
export class Tiendas implements OnInit {
  private readonly api = inject(ExplorarPublicoService);
  private readonly cd = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private peticion?: Subscription;
  vendedores: VendedorPublico[] = [];
  eventos: EventoPublico[] = [];
  eventosActivos: EventoPublico[] = [];
  eventosProgramados: EventoPublico[] = [];
  textoBusqueda = '';
  terminoBuscado = '';
  busquedaActiva = false;
  filtroVista: 'todo' | 'envivo' | 'tiendas' | 'proximas' = 'todo';
  cargando = false;
  error = '';
  ngOnInit() {
    this.cargarDatos();
  }
  cargarDatos() {
    this.peticion?.unsubscribe();
    this.cargando = true;
    this.error = '';
    this.busquedaActiva = false;
    this.terminoBuscado = '';
    this.peticion = forkJoin({
      vendedores: this.api.listarVendedores().pipe(
        catchError(() => {
          this.error = 'No pudimos cargar las tiendas. Reintenta.';
          return of([] as VendedorPublico[]);
        }),
      ),
      eventos: this.api.listarEventos().pipe(
        catchError(() => {
          this.error = 'No pudimos cargar las transmisiones. Reintenta.';
          return of([] as EventoPublico[]);
        }),
      ),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((r) => this.recibir(r));
  }
  ejecutarBusqueda() {
    const texto = this.textoBusqueda.trim();
    if (!texto) {
      this.cargarDatos();
      return;
    }
    this.peticion?.unsubscribe();
    if (texto.length > 120) {
      this.cargando = false;
      this.error = 'La búsqueda admite hasta 120 caracteres';
      return;
    }
    this.cargando = true;
    this.error = '';
    this.busquedaActiva = true;
    this.terminoBuscado = texto;
    this.filtroVista = 'todo';
    this.peticion = this.api
      .buscar(texto)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => this.recibir(r),
        error: () => {
          this.error = 'No pudimos realizar la búsqueda. Reintenta.';
          this.recibir({ vendedores: [], eventos: [] });
        },
      });
  }
  private recibir(r: { vendedores: VendedorPublico[]; eventos: EventoPublico[] }) {
    this.vendedores = r.vendedores;
    this.eventos = r.eventos;
    this.eventosActivos = this.eventos.filter((e) => e.estado === 'activo');
    this.eventosProgramados = this.eventos.filter((e) => e.estado === 'programado');
    this.cargando = false;
    this.cd.markForCheck();
  }
  limpiarBusqueda() {
    this.textoBusqueda = '';
    this.filtroVista = 'todo';
    this.cargarDatos();
  }
  seleccionarVista(vista: 'todo' | 'envivo' | 'tiendas' | 'proximas') {
    this.filtroVista = vista;
  }
  get totalResultados() {
    return this.vendedores.length + this.eventos.length;
  }
  canalesTienda(v: VendedorPublico) {
    return [
      ['tiktok', 'TikTok'],
      ['instagram', 'Instagram'],
      ['facebook', 'Facebook'],
      ['whatsapp', 'WhatsApp'],
      ['enlaceLive', 'Enlace en vivo'],
    ]
      .filter(([campo]) => v[campo as keyof VendedorPublico])
      .map(([, nombre]) => nombre);
  }
  inicialesTienda(nombre = '') {
    return (
      nombre
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0])
        .join('')
        .toUpperCase() || 'M'
    );
  }
  mostrarFecha(fecha?: string) {
    if (!fecha || Number.isNaN(new Date(fecha).getTime())) return 'Sin fecha';
    return new Date(fecha).toLocaleString('es-HN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
