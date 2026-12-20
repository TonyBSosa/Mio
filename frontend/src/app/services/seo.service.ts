import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly router = inject(Router);
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private started = false;
  connect() {
    if (this.started) return;
    this.started = true; this.apply(this.router.url);
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(e => this.apply(e.urlAfterRedirects));
  }
  apply(url: string) {
    const path = url.split(/[?#]/, 1)[0];
    const visible = path === '/tiendas' || path === '/' || path === '/bienvenida' || /^\/ayuda(?:\/[a-z0-9-]+)?$/.test(path) || /^\/catalogo\/[a-f0-9]{24}$/i.test(path) || ['/terminos-y-condiciones', '/politica-de-privacidad'].includes(path);
    this.meta.updateTag({ name: 'robots', content: visible ? 'index,follow' : 'noindex,nofollow,noarchive' });
    let link = this.doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!visible) { link?.remove(); return; }
    let origin = 'https://mio-web.onrender.com';
    const declared = this.doc.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.content;
    try { if (declared) origin = new URL(declared).origin; } catch { /* Origen público conocido. */ }
    const canonical = origin + (path === '/' ? '/bienvenida' : path);
    if (!link) { link = this.doc.createElement('link'); link.rel = 'canonical'; this.doc.head.appendChild(link); }
    link.href = canonical;
    this.meta.updateTag({ property: 'og:url', content: canonical });
    if (path === '/tiendas') this.title.setTitle('Tiendas | MIO');
    if (path === '/' || path === '/bienvenida') this.title.setTitle('MIO | Ventas mediante transmisiones en vivo');
  }
}
