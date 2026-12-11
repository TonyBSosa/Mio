import { TikTokLogin } from '../../shared/tiktok-login/tiktok-login';
import { ChangeDetectorRef, Component, ElementRef, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterModule, TikTokLogin],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements OnInit {
  get volverTikTok() { return this.route.snapshot.queryParamMap.get('volver') || ''; }
  email = '';
  password = '';
  mensaje = '';
  cargando = false;
  mostrarPassword = false;

  constructor(
    private authService: AuthService,
    private elemento: ElementRef<HTMLElement>,
    private detectorCambios: ChangeDetectorRef,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  ngOnInit() {
    if (this.authService.estaAutenticado()) {
      this.continuar();
    }
  }

  alternarPassword() {
    this.mostrarPassword = !this.mostrarPassword;
  }

  login(formulario?: NgForm) {
    if (this.cargando) return;

    if (formulario?.invalid) {
      formulario.control.markAllAsTouched();
      this.mensaje = 'Revisa los campos señalados para continuar.';
      this.detectorCambios.detectChanges();
      this.elemento.nativeElement.querySelector<HTMLElement>('input[aria-invalid="true"]')?.focus();
      return;
    }

    if (!this.email || !this.password) {
      this.mensaje = 'Escribe tu correo electrónico y tu contraseña.';
      return;
    }

    this.cargando = true;
    this.mensaje = '';

    this.authService
      .login(this.email, this.password)
      .subscribe({
        next: (respuesta) => {
          this.password = '';
          if (this.authService.iniciarVerificacion(respuesta)) { this.cargando = false; return; }
          this.authService.guardarSesion(respuesta);
          this.cargando = false;
          this.detectorCambios.detectChanges();

          if (!this.authService.getRol()) {
            this.mensaje = 'No pudimos abrir tu espacio. Inicia sesión de nuevo.';
            this.authService.logout();
            this.detectorCambios.detectChanges();
            return;
          }

          this.continuar();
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

    if (error.status === 401 || mensaje === 'Credenciales invalidas') {
      return 'Correo o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo.';
    }

    if (error.status === 0) return 'No pudimos conectar con MIO. Comprueba tu conexión e inténtalo de nuevo.';
    return mensaje || 'No pudimos iniciar sesión. Inténtalo de nuevo.';
  }

  private continuar() {
    const volver = this.route.snapshot.queryParamMap.get('volver') || '';
    // Dos destinos internos acotados: producto o compras. Sin redirects externos
    // ni parámetros arbitrarios que puedan alterar el contexto comercial.
    if (this.authService.getRol() === 'cliente' && /^\/catalogo\/[a-f\d]{24}\?(?:producto=[a-f\d]{24}|compras=1)$/i.test(volver)) {
      this.router.navigateByUrl(volver);
    } else {
      this.authService.redirigirPorRol();
    }
  }
}
