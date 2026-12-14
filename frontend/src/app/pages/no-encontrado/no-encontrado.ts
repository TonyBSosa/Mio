import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-no-encontrado',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="not-found-page" aria-labelledby="no-encontrado-title">
      <div class="not-found-card">
        <p class="not-found-code">Error 404</p>
        <h1 id="no-encontrado-title">Página no encontrada</h1>
        <p class="not-found-copy">
          El enlace no existe o cambió de dirección. Puedes volver al inicio o explorar las tiendas activas en MIO.
        </p>
        <div class="not-found-actions">
          <a class="btn btn-primary" routerLink="/bienvenida">Volver al inicio</a>
          <a class="btn btn-secondary" routerLink="/tiendas">Explorar tiendas</a>
        </div>
      </div>
    </section>
  `,
  styles: [`
    :host {
      display: block;
      background: var(--canvas-public);
      padding: clamp(2.5rem, 6vw, 4.5rem) 1rem;
    }
    .not-found-page {
      max-inline-size: 640px;
      margin-inline: auto;
    }
    .not-found-card {
      background: var(--paper);
      border: 1px solid var(--rule);
      border-radius: 16px;
      padding: clamp(1.75rem, 4vw, 2.75rem);
      display: grid;
      gap: 0.9rem;
    }
    .not-found-code {
      margin: 0;
      font-family: var(--font-mono);
      font-size: 0.82rem;
      color: var(--ink-secondary);
    }
    h1 {
      margin: 0;
      font-family: var(--font-display);
      font-weight: 500;
      font-size: clamp(1.9rem, 4vw, 2.6rem);
      line-height: 1.1;
      color: var(--ink);
    }
    .not-found-copy {
      margin: 0;
      font-size: 0.98rem;
      line-height: 1.55;
      color: var(--ink-secondary);
    }
    .not-found-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      padding-top: 0.5rem;
    }
    .not-found-actions .btn {
      min-block-size: 44px;
    }
  `],
})
export class NoEncontrado {}
