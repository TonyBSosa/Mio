import { Component, OnInit, ChangeDetectorRef, Input, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { construirAceptacionLegalActual } from '../../legal/legal-metadata';
import { TikTokLoginService } from '../../services/tiktok-login.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-tiktok-login',
  imports: [FormsModule, RouterLink],
  template: `
    @if (available || !hideWhenDisabled) {
      <div class="tk-auth">
        @if (available) {
          <div class="tk-divider"><span>o continúa con</span></div>
          <label class="tk-consent">
            <input
              type="checkbox"
              [(ngModel)]="aceptar"
              [ngModelOptions]="{ standalone: true }"
              [disabled]="busy"
            />
            <span>
              Acepto los <a routerLink="/terminos-y-condiciones">términos</a> y la
              <a routerLink="/politica-de-privacidad">política de privacidad</a> para continuar con TikTok.
            </span>
          </label>
        }

        <button
          type="button"
          class="tk-btn"
          [disabled]="!available || busy || !aceptar"
          (click)="login()"
          [attr.aria-busy]="busy"
        >
          <svg class="tk-logo" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.76a8.28 8.28 0 0 0 4.76 1.5V6.81a4.84 4.84 0 0 1-1-.12Z" />
          </svg>
          <span>{{ busy ? 'Conectando con TikTok…' : label }}</span>
        </button>

        @if (!available) {
          <p class="tk-note" role="status">TikTok no está habilitado en este entorno.</p>
        }
        @if (message) {
          <p class="tk-error" role="alert">{{ message }}</p>
        }
      </div>
    }
  `,
  styles: [`
    .tk-auth { display: grid; gap: 0.75rem; margin-top: 0.25rem; width: 100%; }
    .tk-divider { display: flex; align-items: center; gap: 0.75rem; color: var(--muted, #434a46); font-size: 0.82rem; }
    .tk-divider::before, .tk-divider::after { content: ''; flex: 1; height: 1px; background: var(--rule, #ded8cc); }
    .tk-consent { display: flex; align-items: flex-start; gap: 0.55rem; font-size: 0.84rem; line-height: 1.45; color: var(--ink, #141816); cursor: pointer; }
    .tk-consent input { margin-top: 0.2rem; flex-shrink: 0; accent-color: var(--brand, #0a3d2e); }
    .tk-consent a { color: var(--brand, #0a3d2e); font-weight: 500; text-decoration: underline; text-underline-offset: 2px; }
    .tk-btn {
      width: 100%;
      min-height: 48px;
      padding: 0.7rem 1.25rem;
      border: 1px solid #111111;
      border-radius: 999px;
      background: #111111;
      color: #ffffff;
      font-family: var(--font-sans, 'DM Sans', sans-serif);
      font-size: 0.95rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.6rem;
      cursor: pointer;
      transition: background-color 0.15s ease, opacity 0.15s ease;
    }
    .tk-btn:hover:not(:disabled) { background: #000000; }
    .tk-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .tk-logo { width: 18px; height: 18px; flex-shrink: 0; }
    .tk-note { margin: 0; font-size: 0.84rem; color: var(--muted, #434a46); }
    .tk-error { margin: 0; font-size: 0.84rem; color: #991b1b; }
  `],
})
export class TikTokLogin implements OnInit {
  @Input() label = 'Continuar con TikTok';
  @Input() hideWhenDisabled = false;
  @Input() registrationRole?: 'cliente' | 'vendedor';
  @Input() volver = '';
  enabled = false;
  busy = false;
  message = '';
  aceptar = false;
  private registrationRoles: ('cliente' | 'vendedor')[] = ['cliente'];
  get available() {
    return (
      this.enabled &&
      (!this.registrationRole || this.registrationRoles.includes(this.registrationRole))
    );
  }
  private service = inject(TikTokLoginService);
  private router = inject(Router);
  private auth = inject(AuthService);
  private cd = inject(ChangeDetectorRef);

  ngOnInit() {
    this.service.status().subscribe({
      next: (s) => {
        this.enabled = s.enabled;
        this.registrationRoles = s.registrationRoles || ['cliente'];
        this.cd.markForCheck();
      },
      error: () => {
        this.enabled = false;
        this.cd.markForCheck();
      },
    });
  }

  async login() {
    if (!this.available || this.busy || !this.aceptar) return;
    this.busy = true;
    this.message = '';
    try {
      const legal = construirAceptacionLegalActual();
      const registration = this.registrationRole ? { ...legal, rol: this.registrationRole } : legal;
      const destination = await this.service.login(this.volver, undefined, registration);
      if (destination) await this.router.navigateByUrl(destination);
      else this.auth.redirigirPorRol();
    } catch (e) {
      this.message = e instanceof Error ? e.message : 'No se pudo iniciar sesión con TikTok.';
    } finally {
      this.busy = false;
      this.cd.markForCheck();
    }
  }
}
