import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  inject,
  ChangeDetectorRef,
  DestroyRef,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BuyerLiveLinkService, BuyerLinkState } from '../../services/buyer-live-link.service';
import { TikTokLogin } from '../tiktok-login/tiktok-login';
import { StatusBadgeComponent } from '../ui/status-badge/status-badge';

@Component({
  selector: 'mio-buyer-live-link',
  imports: [DatePipe, TikTokLogin, StatusBadgeComponent],
  template: `
    @if (state?.available) {
      <section
        class="link-banner"
        [class.link-banner--verified]="state?.linked"
        [class.link-banner--provisional]="state?.provisional && !state?.linked"
        aria-label="Estado de vinculación de compras del LIVE"
      >
        <div class="link-banner__head">
          <div class="link-banner__badges">
            @if (state?.linked) {
              <mio-status-badge tone="success" [dot]="true">Identidad verificada</mio-status-badge>
            } @else if (state?.provisional) {
              <mio-status-badge tone="warning" [dot]="true">Coincidencia provisional</mio-status-badge>
            } @else if (state?.requiresTikTok) {
              <mio-status-badge tone="brand">Vincular TikTok</mio-status-badge>
            } @else {
              <mio-status-badge tone="neutral">Búsqueda automática</mio-status-badge>
            }

            @if (state?.source === 'TIKTOK_CONTROLLED') {
              <span class="controlled-tag">Ensayo controlado: no acredita un ID Webcast real</span>
            }
          </div>
        </div>

        @if (state?.requiresTikTok) {
          <p class="link-banner__copy">
            Conecta tu cuenta de TikTok para localizar reservas capturadas en transmisiones LIVE de esta tienda.
          </p>
          <div class="link-banner__cta">
            <app-tiktok-login [volver]="'/catalogo/' + vendedorId + '?compras=1'" />
          </div>
        } @else {
          @if (state?.linked) {
            <p class="link-banner__copy" role="status">
              Tus reservas verificadas en esta tienda se muestran automáticamente abajo.
            </p>
          } @else if (state?.provisional) {
            <p class="link-banner__copy link-banner__copy--warn" role="status">
              Se localizó una coincidencia provisional. Por seguridad, no se muestran ni habilitan reservas privadas hasta que la tienda verifique la titularidad.
            </p>
          } @else {
            <p class="link-banner__copy">
              Las reservas con vínculo verificado aparecen automáticamente. Nunca solicitamos escribir nombres de usuario.
            </p>
          }

          <details class="link-exception">
            <summary>¿Faltan compras o necesitas revisión asistida?</summary>
            <div class="link-exception__body">
              <p>
                Tu reserva conserva su vigencia hasta el vencimiento comercial aunque concluya el plazo de recuperación automática. Puedes pedir revisión a la tienda.
              </p>
              <div class="link-exception__actions">
                @if (state?.assistedReviewAvailable !== false) {
                <button type="button" class="btn-secondary btn-small" [disabled]="busy" (click)="review()">
                  Solicitar revisión a la tienda
                </button>
                }
                @if (state?.challengeAvailable && !state?.linked) {
                  <button type="button" class="btn-ghost btn-small" [disabled]="busy" (click)="issue()">
                    Verificación excepcional en el LIVE
                  </button>
                }
              </div>

              @if (code && state?.challengeAvailable && !state?.linked) {
                <div class="challenge-box">
                  <span>Publica este código temporal desde tu cuenta en el chat del LIVE:</span>
                  <code>{{ code }}</code>
                  <small>Vence a las {{ expiresAt | date: 'HH:mm' }}. Se comprobará automáticamente.</small>
                </div>
              }
            </div>
          </details>
        }

        @if (message) {
          <p class="link-feedback link-feedback--ok" role="status">{{ message }}</p>
        }
        @if (error) {
          <p class="link-feedback link-feedback--err" role="alert">{{ error }}</p>
        }
      </section>
    }
  `,
  styles: [`
    :host { display: block; margin-block-end: var(--space-4); }
    .link-banner { padding: var(--space-3) var(--space-4); border-radius: var(--radius-md); background: var(--canvas); border: 1px solid var(--border); display: grid; gap: var(--space-2); }
    .link-banner--verified { background: var(--success-soft); border-color: var(--success-border); }
    .link-banner--provisional { background: var(--warning-soft); border-color: var(--warning-border); }
    .link-banner__badges { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
    .controlled-tag { font-family: var(--font-mono); font-size: 0.68rem; font-weight: 700; padding: 2px 7px; border-radius: var(--radius-xs); background: var(--surface); border: 1px solid var(--border); color: var(--ink-secondary); }
    .link-banner__copy { margin: 0; font-size: var(--text-xs); color: var(--ink-secondary); line-height: 1.45; }
    .link-banner__copy--warn { color: var(--ink); font-weight: 600; }
    .link-banner__cta { margin-block-start: 2px; }
    .link-exception { border-block-start: 1px solid rgba(18, 28, 25, 0.08); padding-block-start: 6px; font-size: var(--text-xs); }
    .link-exception summary { cursor: pointer; font-weight: 650; color: var(--ink-secondary); }
    .link-exception__body { padding-block-start: var(--space-2); display: grid; gap: var(--space-2); color: var(--muted); }
    .link-exception__body p { margin: 0; }
    .link-exception__actions { display: flex; flex-wrap: wrap; gap: 6px; }
    .challenge-box { padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); background: var(--surface); border: 1px solid var(--brand-border); display: grid; gap: 4px; color: var(--ink); }
    .challenge-box code { font-family: var(--font-mono); font-size: var(--text-xs); font-weight: 700; padding: 6px 8px; border-radius: var(--radius-xs); background: var(--brand-soft); color: var(--brand); overflow-wrap: anywhere; }
    .link-feedback { margin: 0; padding: 6px 10px; border-radius: var(--radius-xs); font-size: var(--text-xs); font-weight: 600; }
    .link-feedback--ok { background: var(--surface); border: 1px solid var(--brand-border); color: var(--brand); }
    .link-feedback--err { background: var(--danger-soft); border: 1px solid var(--danger-border); color: var(--danger); }
  `],
})
export class BuyerLiveLink implements OnChanges {
  @Input() vendedorId = '';
  @Output() verified = new EventEmitter<void>();
  private api = inject(BuyerLiveLinkService);
  private cd = inject(ChangeDetectorRef);
  private destroy = inject(DestroyRef);
  private timer?: ReturnType<typeof setTimeout>;
  private notified = false;
  state?: BuyerLinkState;
  code = '';
  expiresAt?: string;
  busy = false;
  error = '';
  message = '';

  constructor() {
    this.destroy.onDestroy(() => clearTimeout(this.timer));
  }

  ngOnChanges() {
    clearTimeout(this.timer);
    this.notified = false;
    this.code = '';
    this.error = '';
    this.message = '';
    this.state = undefined;
    if (this.vendedorId) this.refresh();
  }

  refresh(notify = false) {
    this.busy = true;
    this.api
      .state(this.vendedorId)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (s) => {
          this.state = s;
          this.busy = false;
          if (s.linked) {
            this.code = '';
            if (!this.notified || notify) {
              this.notified = true;
              this.verified.emit();
            }
          } else if (this.code && Date.parse(this.expiresAt || '') > Date.now()) {
            this.timer = setTimeout(() => this.refresh(), 3000);
          }
          this.cd.markForCheck();
        },
        error: () => {
          this.state = { available: false, linked: false };
          this.busy = false;
          this.cd.markForCheck();
        },
      });
  }

  issue() {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    this.api
      .issue(this.vendedorId)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          this.busy = false;
          this.code = r.code || '';
          this.expiresAt = r.expiresAt;
          this.refresh();
          this.cd.markForCheck();
        },
        error: (e) => {
          this.busy = false;
          this.error = e.error?.mensaje || 'No se pudo emitir el código de verificación.';
          this.cd.markForCheck();
        },
      });
  }

  review() {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    this.api
      .review(this.vendedorId)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => {
          this.busy = false;
          this.message = 'Solicitud de revisión enviada. Contacta a la tienda para completar la verificación.';
          this.cd.markForCheck();
        },
        error: () => {
          this.busy = false;
          this.error = 'No se pudo registrar la revisión en este momento. Contacta a la tienda.';
          this.cd.markForCheck();
        },
      });
  }
}
