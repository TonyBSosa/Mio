import { Component, Input } from '@angular/core';

@Component({
  selector: 'infra-provider-logo',
  standalone: true,
  template: `
    <span class="prov-logo" [attr.data-provider]="normalized">
      @switch (normalized) {
        @case ('render') {
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3a9 9 0 1 0 9 9h-4.5a4.5 4.5 0 1 1-4.5-4.5V3Z" fill="currentColor" />
            <circle cx="16.5" cy="7.5" r="2.2" fill="currentColor" opacity="0.65" />
          </svg>
        }
        @case ('mongodb') {
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 2.5C12 2.5 7 7.8 7 13.2c0 3.7 2.2 6.4 4.3 7.4V22h1.4v-1.4c2.1-1 4.3-3.7 4.3-7.4C17 7.8 12 2.5 12 2.5Z" fill="currentColor" />
          </svg>
        }
        @case ('supabase') {
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M13.3 21.2c-.5.6-1.5.2-1.5-.6v-7.1H5.5c-.8 0-1.3-1-.7-1.6L11.7 2.8c.5-.6 1.5-.2 1.5.6v7.1h6.3c.8 0 1.3 1 .7 1.6l-6.9 9.1Z" fill="currentColor" />
          </svg>
        }
        @case ('euler') {
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path d="M4 9c3-3 6-3 8 0s5 3 8 0" />
            <path d="M4 15c3-3 6-3 8 0s5 3 8 0" />
          </svg>
        }
        @case ('tiktok') {
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M15.6 3h2.6c.2 2.2 1.6 3.7 3.8 4v2.7c-1.4 0-2.7-.4-3.8-1.2v6.3a5.6 5.6 0 1 1-4.8-5.5v2.8a2.9 2.9 0 1 0 2.2 2.8V3Z" />
          </svg>
        }
        @case ('brevo') {
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <path d="m4 7 8 6 8-6" />
          </svg>
        }
        @case ('github') {
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 3 .8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7c-.1-.3-.4-1.3.1-2.7 0 0 .9-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7a3.9 3.9 0 0 1 1 2.7c0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z" />
          </svg>
        }
        @default {
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="4" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        }
      }
    </span>
  `,
  styles: [`
    .prov-logo {
      display: inline-grid; place-items: center;
      width: 34px; height: 34px; border-radius: 11px;
      background: rgba(255, 255, 255, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.85);
      box-shadow: 0 3px 8px rgba(16, 24, 47, 0.06);
      color: var(--cb-ink, #10182f);
    }
    .prov-logo svg { width: 18px; height: 18px; }
    .prov-logo[data-provider='render'] { color: #8174ef; }
    .prov-logo[data-provider='mongodb'] { color: #25b982; }
    .prov-logo[data-provider='supabase'] { color: #16a34a; }
    .prov-logo[data-provider='euler'] { color: #5369b2; }
    .prov-logo[data-provider='tiktok'] { color: #10182f; }
    .prov-logo[data-provider='brevo'] { color: #0284c7; }
    .prov-logo[data-provider='github'] { color: #1e293b; }
    :host-context([data-theme='dark']) .prov-logo {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.14);
      color: #f1f4ff;
    }
    :host-context([data-theme='dark']) .prov-logo[data-provider='tiktok'],
    :host-context([data-theme='dark']) .prov-logo[data-provider='github'] { color: #f1f4ff; }
  `],
})
export class ProviderLogoComponent {
  @Input({ required: true }) providerId = '';

  get normalized(): string {
    const id = this.providerId.toLowerCase();
    if (id.includes('render')) return 'render';
    if (id.includes('mongo')) return 'mongodb';
    if (id.includes('supabase')) return 'supabase';
    if (id.includes('euler')) return 'euler';
    if (id.includes('tiktok')) return 'tiktok';
    if (id.includes('brevo')) return 'brevo';
    if (id.includes('github')) return 'github';
    return 'generic';
  }
}
