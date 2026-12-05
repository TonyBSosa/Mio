import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { TikTokLogin } from '../../shared/tiktok-login/tiktok-login';
import {
  LEGAL_DOCUMENT_META,
  construirAceptacionLegalActual,
} from '../../legal/legal-metadata';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterModule, TikTokLogin],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register implements OnInit {
  @ViewChild('terminosInput') terminosInput?: ElementRef<HTMLInputElement>;

  nombre = '';
  email = '';
  password = '';
  aceptaTerminos = false;
  terminosTocado = false;
  mensaje = '';
  cargando = false;
  mostrarPassword = false;
  rolRegistro: 'vendedor' | 'cliente' = 'vendedor';
  titulo = 'Crear cuenta de vendedor';
  readonly versionTerminos = LEGAL_DOCUMENT_META.terminosVersion;

  constructor(
    private authService: AuthService,
    private router: Router,
    private detectorCambios: ChangeDetectorRef,
  ) {}

  get mostrarErrorTerminos(): boolean {
    return this.terminosTocado && !this.aceptaTerminos;
  }

  ngOnInit() {
    const ruta = this.router.url;

    if (ruta.includes('register-cliente')) {
      this.rolRegistro = 'cliente';
      this.titulo = 'Crear cuenta de cliente';
    } else {
      this.rolRegistro = 'vendedor';
      this.titulo = 'Crear cuenta de vendedor';
    }
  }

  cambiarRol(rol: 'vendedor' | 'cliente') {
    this.rolRegistro = rol;
    this.titulo = rol === 'cliente' ? 'Crear cuenta de cliente' : 'Crear cuenta de vendedor';
    this.mensaje = '';
    this.terminosTocado = false;
    this.detectorCambios.markForCheck();
  }

  alternarPassword() {
    this.mostrarPassword = !this.mostrarPassword;
    this.detectorCambios.markForCheck();
  }

  alCambiarTerminos() {
    this.terminosTocado = true;
    if (this.aceptaTerminos && this.mensaje.includes('términos')) {
      this.mensaje = '';
    }
    this.detectorCambios.markForCheck();
  }

  register() {
    if (this.cargando) return;

    if (!this.nombre || !this.email || !this.password) {
      this.mensaje = 'Nombre, email y password son obligatorios';
      this.detectorCambios.markForCheck();
      return;
    }

    if (!this.aceptaTerminos) {
      this.terminosTocado = true;
      this.mensaje =
        'Debes aceptar los términos y condiciones y la política de privacidad para continuar';
      this.detectorCambios.markForCheck();
      this.terminosInput?.nativeElement.focus();
      return;
    }

    this.cargando = true;
    this.mensaje = '';

    this.authService
      .register(
        this.nombre,
        this.email,
        this.password,
        this.rolRegistro,
        construirAceptacionLegalActual(),
      )
      .subscribe({
        next: (respuesta) => {
          this.password = '';
          if (this.authService.iniciarVerificacion(respuesta)) { this.cargando = false; return; }
          this.authService.guardarSesion(respuesta);
          this.cargando = false;
          this.detectorCambios.detectChanges();
          this.authService.redirigirPorRol();
        },
        error: (error) => {

          this.mensaje = this.obtenerMensajeError(error);
          this.cargando = false;
          this.detectorCambios.detectChanges();
        },
      });
  }

  obtenerMensajeError(error: any) {
    const mensaje = error.error?.mensaje || '';

    if (mensaje === 'Ya existe un usuario con ese email') {
      return 'Ya hay una cuenta registrada con ese correo';
    }

    return mensaje || 'Error al registrar usuario';
  }
}
