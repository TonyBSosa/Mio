import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { AuthService } from '../../../services/auth.service';
import { ExplorarPublicoService } from '../../../services/explorar-publico.service';

@Component({
  selector: 'app-inicio-cliente',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './inicio-cliente.html',
  styleUrl: './inicio-cliente.css',
})
export class InicioCliente implements OnInit {
  vendedores: any[] = [];
  eventos: any[] = [];
  eventosActivos: any[] = [];
  eventosProgramados: any[] = [];
  textoBusqueda = '';
  terminoBuscado = '';
  busquedaActiva = false;
  filtroVista: 'todo' | 'envivo' | 'tiendas' | 'proximas' = 'todo';
  usuario: any = null;
  mensaje = '';
  error = '';
  cargando = false;
  private peticionesActivas = 0;

  constructor(
    private authService: AuthService,
    private explorarPublicoService: ExplorarPublicoService,
    private router: Router,
    private detectorCambios: ChangeDetectorRef,
  ) {}

  ngOnInit() {
    this.usuario = this.authService.getUsuario();
    this.cargarDatos();
  }

  cargarDatos() {
    this.cargando = true;
    this.error = '';
    this.peticionesActivas = 2;
    this.listarVendedores();
    this.listarEventos();
  }

  listarVendedores() {
    this.explorarPublicoService.listarVendedores().subscribe({
      next: (respuesta: any) => {
        this.vendedores = Array.isArray(respuesta) ? respuesta : [];
        this.finalizarCarga();
      },
      error: (error) => {
        console.error('Error al listar vendedores', error);
        this.error = error.error?.mensaje || 'Error al listar vendedores';
        this.finalizarCarga();
      },
    });
  }

  listarEventos() {
    this.explorarPublicoService.listarEventos().subscribe({
      next: (respuesta: any) => {
        this.eventos = Array.isArray(respuesta) ? respuesta : [];
        this.eventosActivos = this.eventos.filter((evento) => evento.estado === 'activo');
        this.eventosProgramados = this.eventos.filter(
          (evento) => evento.estado === 'programado'
        );
        this.finalizarCarga();
      },
      error: (error) => {
        console.error('Error al listar eventos', error);
        this.error = error.error?.mensaje || 'Error al listar eventos';
        this.finalizarCarga();
      },
    });
  }

  finalizarCarga() {
    this.peticionesActivas = Math.max(0, this.peticionesActivas - 1);
    if (this.peticionesActivas === 0) {
      this.cargando = false;
    }
    this.detectorCambios.detectChanges();
  }

  ejecutarBusqueda() {
    const q = this.textoBusqueda.trim();
    if (!q) {
      this.busquedaActiva = false;
      this.terminoBuscado = '';
      this.cargarDatos();
      return;
    }

    this.cargando = true;
    this.error = '';
    this.busquedaActiva = true;
    this.terminoBuscado = q;
    this.filtroVista = 'todo';
    this.peticionesActivas = 1;

    this.explorarPublicoService.buscar(q).subscribe({
      next: (resultado: any) => {
        this.vendedores = Array.isArray(resultado?.vendedores) ? resultado.vendedores : [];
        this.eventos = Array.isArray(resultado?.eventos) ? resultado.eventos : [];
        this.eventosActivos = this.eventos.filter((evento) => evento.estado === 'activo');
        this.eventosProgramados = this.eventos.filter(
          (evento) => evento.estado === 'programado'
        );
        this.finalizarCarga();
      },
      error: (error) => {
        console.error('Error al buscar', error);
        this.error = error.error?.mensaje || 'Error al realizar la búsqueda';
        this.finalizarCarga();
      },
    });
  }

  limpiarBusqueda() {
    this.textoBusqueda = '';
    this.terminoBuscado = '';
    this.busquedaActiva = false;
    this.filtroVista = 'todo';
    this.cargarDatos();
  }

  seleccionarVista(vista: 'todo' | 'envivo' | 'tiendas' | 'proximas') {
    this.filtroVista = vista;
  }

  canalesTienda(vendedor: any): string[] {
    if (!vendedor) {
      return [];
    }
    const canales: string[] = [];
    if (vendedor.tiktok) canales.push('TikTok');
    if (vendedor.instagram) canales.push('Instagram');
    if (vendedor.facebook) canales.push('Facebook');
    if (vendedor.whatsapp) canales.push('WhatsApp');
    if (vendedor.enlaceLive) canales.push('Enlace en vivo');
    return canales;
  }

  get totalResultados(): number {
    return (
      this.vendedores.length +
      this.eventosActivos.length +
      this.eventosProgramados.length
    );
  }

  mostrarMensajeFaseSiguiente() {
    this.mensaje = 'Esta funcion estara disponible en la siguiente fase.';
    this.detectorCambios.detectChanges();
  }

  mostrarFecha(fecha: any) {
    if (!fecha) {
      return 'Sin fecha';
    }

    const fechaObjeto = new Date(fecha);

    if (Number.isNaN(fechaObjeto.getTime())) {
      return 'Sin fecha';
    }

    return fechaObjeto.toLocaleString('es-HN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  inicialesTienda(nombre: string = '') {
    return nombre.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(parte => parte[0]).join('').toUpperCase() || 'M';
  }

  cerrarSesion() {
    this.authService.logout();
  }
}
