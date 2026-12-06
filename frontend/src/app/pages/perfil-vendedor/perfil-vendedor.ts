import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { PerfilVendedorService } from '../../services/perfil-vendedor.service';
import { ToastService } from '../../services/toast.service';
import { PageHeaderComponent } from '../../shared/ui/page-header/page-header';

@Component({
  selector: 'app-perfil-vendedor',
  imports: [FormsModule, RouterModule, PageHeaderComponent],
  templateUrl: './perfil-vendedor.html',
  styleUrl: './perfil-vendedor.css',
})
export class PerfilVendedor implements OnInit {
  perfil = {
    mostrarPrecios: true,
    mostrarWhatsApp: true,
    nombrePublico: '',
    descripcion: '',
    facebook: '',
    instagram: '',
    tiktok: '',
    whatsapp: '',
    enlaceLive: '',
    modalidadesEntrega: {
      local: {
        activo: false,
        direccion: '',
        googleMapsUrl: '',
        fotoUrl: '',
        horario: '',
        referencia: '',
      },
      encomienda: {
        activo: false,
        empresas: '',
        costoReferencia: 0,
        notas: '',
      },
      puntoComun: {
        activo: false,
        zonasFrecuentes: '',
        notas: '',
      },
    },
  };

  fotoLocalConError = false;

  private readonly toast = inject(ToastService);
  private _mensaje = '';
  get mensaje(): string {
    return this._mensaje;
  }
  set mensaje(valor: string) {
    this._mensaje = valor;
    if (valor) {
      this.toast.exito(valor);
    }
  }
  error = '';
  cargando = false;
  usuario: any = null;
  enlaceCatalogo = '';
  enlaceCopiado = false;
  redesAbiertas = true;

  constructor(
    private authService: AuthService,
    private perfilVendedorService: PerfilVendedorService,
    private router: Router,
    private detectorCambios: ChangeDetectorRef,
  ) {}

  ngOnInit() {
    this.usuario = this.authService.getUsuario();
    this.enlaceCatalogo = `/catalogo/${this.usuario?._id || this.usuario?.id || ''}`;
    this.authService.obtenerPerfil().subscribe({ next: usuario => { this.usuario = usuario; this.detectorCambios.detectChanges(); }, error: () => {} });
    this.cargarPerfil();
  }

  private mapearModalidades(raw: any) {
    const local = raw?.local || {};
    const encomienda = raw?.encomienda || {};
    const puntoComun = raw?.puntoComun || {};
    return {
      local: {
        activo: Boolean(local.activo),
        direccion: local.direccion || '',
        googleMapsUrl: local.googleMapsUrl || '',
        fotoUrl: local.fotoUrl || '',
        horario: local.horario || '',
        referencia: local.referencia || '',
      },
      encomienda: {
        activo: Boolean(encomienda.activo),
        empresas: encomienda.empresas || '',
        costoReferencia: Number(encomienda.costoReferencia) || 0,
        notas: encomienda.notas || '',
      },
      puntoComun: {
        activo: Boolean(puntoComun.activo),
        zonasFrecuentes: puntoComun.zonasFrecuentes || '',
        notas: puntoComun.notas || '',
      },
    };
  }

  cargarPerfil() {
    this.cargando = true;
    this.error = '';

    this.perfilVendedorService.obtenerMiPerfil().subscribe({
      next: (respuesta: any) => {
        this.fotoLocalConError = false;
        this.perfil = {
          mostrarPrecios: respuesta.mostrarPrecios !== false,
          mostrarWhatsApp: respuesta.mostrarWhatsApp !== false,
          nombrePublico: respuesta.nombrePublico || '',
          descripcion: respuesta.descripcion || '',
          facebook: respuesta.facebook || '',
          instagram: respuesta.instagram || '',
          tiktok: respuesta.tiktok || '',
          whatsapp: respuesta.whatsapp || '',
          enlaceLive: respuesta.enlaceLive || '',
          modalidadesEntrega: this.mapearModalidades(respuesta.modalidadesEntrega),
        };
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        console.error('Error al cargar perfil publico', error);
        this.error = error.error?.mensaje || 'Error al cargar perfil publico';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  guardarPerfil() {
    this.mensaje = '';
    this.error = '';
    this.cargando = true;

    this.perfilVendedorService.guardarMiPerfil(this.perfil).subscribe({
      next: (respuesta: any) => {
        this.fotoLocalConError = false;
        this.perfil = {
          mostrarPrecios: respuesta.mostrarPrecios !== false,
          mostrarWhatsApp: respuesta.mostrarWhatsApp !== false,
          nombrePublico: respuesta.nombrePublico || '',
          descripcion: respuesta.descripcion || '',
          facebook: respuesta.facebook || '',
          instagram: respuesta.instagram || '',
          tiktok: respuesta.tiktok || '',
          whatsapp: respuesta.whatsapp || '',
          enlaceLive: respuesta.enlaceLive || '',
          modalidadesEntrega: this.mapearModalidades(respuesta.modalidadesEntrega),
        };
        this.mensaje = 'Perfil publico guardado correctamente';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
      error: (error) => {
        console.error('Error al guardar perfil publico', error);
        this.error = error.error?.mensaje || 'Error al guardar perfil publico';
        this.cargando = false;
        this.detectorCambios.detectChanges();
      },
    });
  }

  contarModalidadesActivas(): number {
    const m = this.perfil.modalidadesEntrega;
    return [m.local.activo, m.encomienda.activo, m.puntoComun.activo].filter(Boolean).length;
  }

  obtenerFotoLocalUrl(): string {
    const raw = (this.perfil.modalidadesEntrega.local.fotoUrl || '').trim();
    if (!raw) return '';
    if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('/') || raw.startsWith('data:')) {
      return raw;
    }
    return `https://${raw}`;
  }

  obtenerEnlaceMaps(valor: string): string {
    const limpio = (valor || '').trim();
    if (!limpio) return '';
    if (limpio.startsWith('http://') || limpio.startsWith('https://')) return limpio;
    if (limpio.includes('maps.google') || limpio.includes('goo.gl/maps') || limpio.includes('maps.app.goo.gl')) {
      return `https://${limpio}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(limpio)}`;
  }

  obtenerInicialesTienda(): string {
    const base = (this.perfil.nombrePublico || this.usuario?.nombre || 'Tienda').trim();
    const partes = base.split(/\s+/).filter(Boolean);
    if (partes.length >= 2) {
      return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
    }
    return base.slice(0, 2).toUpperCase();
  }

  contarCanalesActivos(): number {
    return [
      this.perfil.whatsapp,
      this.perfil.enlaceLive,
      this.perfil.instagram,
      this.perfil.facebook,
      this.perfil.tiktok,
    ].filter((valor) => Boolean(valor && valor.trim())).length;
  }

  contarRedesSociales(): number {
    return [this.perfil.instagram, this.perfil.facebook, this.perfil.tiktok].filter((valor) =>
      Boolean(valor && valor.trim()),
    ).length;
  }

  copiarEnlaceCatalogo() {
    const origen = typeof window !== 'undefined' ? window.location.origin : '';
    const urlCompleta = `${origen}${this.enlaceCatalogo}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(urlCompleta).then(() => {
        this.enlaceCopiado = true;
        this.detectorCambios.detectChanges();
        setTimeout(() => {
          this.enlaceCopiado = false;
          this.detectorCambios.detectChanges();
        }, 2500);
      });
    } else {
      this.enlaceCopiado = true;
    }
  }

  cerrarSesion() {
    this.authService.logout();
  }
}
