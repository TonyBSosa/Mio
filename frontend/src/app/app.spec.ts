import { AccountPolicyService } from './services/account-policy.service';
import { vi } from 'vitest';
import { of } from 'rxjs';
import { ResumenService } from './services/resumen.service';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { Component } from '@angular/core';
import { Productos } from './pages/productos/productos';
import { CatalogoPublico } from './pages/catalogo-publico/catalogo-publico';
import { PerfilVendedor } from './pages/perfil-vendedor/perfil-vendedor';
import { Bienvenida } from './pages/bienvenida/bienvenida';
import { Ayuda } from './pages/ayuda/ayuda';
import { GuiaBienvenida } from './shared/guia-bienvenida/guia-bienvenida';
import { GuiaBienvenidaService } from './shared/guia-bienvenida/guia-bienvenida.service';
import { InicioCliente } from './pages/cliente/inicio-cliente/inicio-cliente';
import { Lives } from './pages/lives/lives';
import { Clientes } from './pages/clientes/clientes';
import { Pedidos } from './pages/pedidos/pedidos';
import { Dashboard } from './pages/dashboard/dashboard';
import { paginarLista } from './shared/ui/pagination/pagination';

@Component({ standalone: true, template: '<p>Dummy</p>' })
class DummyComponent {}

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideRouter([
          { path: 'bienvenida', component: DummyComponent },
          { path: 'ayuda', component: DummyComponent },
          { path: 'ayuda/:slug', component: DummyComponent },
          { path: 'terminos-y-condiciones', component: DummyComponent },
          { path: 'politica-de-privacidad', component: DummyComponent },
          { path: 'dashboard', component: DummyComponent },
          { path: 'pedidos', component: DummyComponent },
          { path: 'live-activo', component: DummyComponent },
          { path: 'clientes', component: DummyComponent },
          { path: 'productos', component: DummyComponent },
          { path: 'resumen', component: DummyComponent },
          { path: 'cliente/inicio', component: DummyComponent },
          { path: 'cliente/perfil', component: DummyComponent },
          { path: 'catalogo/:id', component: DummyComponent },
        ]),
      ],
    }).compileComponents();
  });

  it('oculta todos los accesos multirrol en ambos espacios comerciales', async () => {
    const policy=TestBed.inject(AccountPolicyService);
    vi.spyOn(policy,'load').mockReturnValue(of(false));
    for(const rol of ['cliente','vendedor']) {
      localStorage.setItem('token','x.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+1800}))+'.x');
      localStorage.setItem('usuario',JSON.stringify({_id:'same-user',nombre:'Cuenta',rol}));
      const fixture=TestBed.createComponent(App);fixture.detectChanges();await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('a[href="/cuenta"]')).toBeNull();
      fixture.destroy();
    }
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('shows one buyer header with explore and profile navigation', async () => {
    localStorage.setItem('token', 'test');
    localStorage.setItem('usuario', JSON.stringify({ nombre: 'Ana', rol: 'cliente' }));
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/cliente/perfil');
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('header').length).toBe(1);
    expect(element.querySelector('.workspace-sidebar')).toBeNull();
    expect(element.querySelector('.cliente-nav a[href="/cliente/inicio"]')).toBeTruthy();
    expect(element.querySelector('.cliente-nav a.active')?.textContent).toContain('Mi perfil');
  });

  it('should render public header and skip link on public routes', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.skip-link')?.textContent).toContain('Saltar al contenido');
    expect(compiled.querySelector('.brand strong')?.textContent).toContain('MIO');
  });

  it('keeps buyer identity and profile access when entering a store and returning', async () => {
    localStorage.setItem('token', 'test');
    localStorage.setItem('usuario', JSON.stringify({ nombre: 'Andrea Mejía', rol: 'cliente' }));
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/cliente/inicio');
    fixture.detectChanges();
    await router.navigateByUrl('/catalogo/tienda-1');
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('header').length).toBe(1);
    expect(element.querySelector('.buyer-identity')?.textContent).toContain('Andrea Mejía');
    expect(element.querySelector('.buyer-identity')?.textContent).toContain('Comprador');
    const profile = element.querySelector('.cliente-nav a[href="/cliente/perfil"]') as HTMLAnchorElement;
    expect(profile).toBeTruthy();
    profile.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/cliente/perfil');
    expect(localStorage.getItem('token')).toBe('test');
  });

  it('keeps the public catalogue navigation for visitors', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/catalogo/tienda-1');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.app-header')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.cliente-nav')).toBeNull();
  });

  it('should switch to seller workspace shell with sidebar and mobile bottom nav on seller routes', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/dashboard');
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.workspace-sidebar')).toBeTruthy();
    expect(compiled.querySelector('.mobile-bottom-nav')).toBeTruthy();
    expect(compiled.querySelector('.workspace-breadcrumb__current')?.textContent).toContain('Resumen de tienda');
  });

  it('should highlight only the active route in mobile drawer and close via button or backdrop', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/dashboard');
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const trigger = compiled.querySelector('.mobile-menu-trigger') as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const activeLinks = Array.from(compiled.querySelectorAll('.mobile-drawer__nav a.active'));
    expect(activeLinks.length).toBe(1);
    expect(activeLinks[0].textContent).toContain('Mi tienda (Dashboard)');

    const closeBtn = compiled.querySelector('.drawer-close-btn') as HTMLButtonElement;
    closeBtn.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.mobile-drawer')).toBeNull();
  });

  it('should update workspace breadcrumb for Incremento 3 routes (/productos, /clientes, /resumen)', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(App);

    await router.navigateByUrl('/productos');
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.workspace-breadcrumb__current')?.textContent).toContain('Catálogo de productos');

    await router.navigateByUrl('/clientes');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(compiled.querySelector('.workspace-breadcrumb__current')?.textContent).toContain('Directorio de clientes');

    await router.navigateByUrl('/resumen');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(compiled.querySelector('.workspace-breadcrumb__current')?.textContent).toContain('Reportes y cierres');
  });

  it('should handle broken product image fallback and protect reserved products linked to orders', () => {
    const fixture = TestBed.createComponent(Productos);
    const comp = fixture.componentInstance;

    const prodSinFoto = { _id: 'p1', nombre: 'Cafetera Italiana', foto: '' };
    expect(comp.tieneFotoValida(prodSinFoto)).toBe(false);
    expect(comp.tieneErrorFoto(prodSinFoto)).toBe(false);

    const prodFotoRota = { _id: 'p2', nombre: 'Lámpara de Mesa', foto: 'https://invalid.example/broken.jpg' };
    expect(comp.tieneFotoValida(prodFotoRota)).toBe(true);
    comp.marcarErrorFoto(prodFotoRota);
    expect(comp.tieneFotoValida(prodFotoRota)).toBe(false);
    expect(comp.tieneErrorFoto(prodFotoRota)).toBe(true);

    // Producto apartado manualmente (sin pedido vinculado) requiere confirmación antes de reactivar
    const prodApartadoManual = { _id: 'p3', nombre: 'Reloj de Pared', estado: 'apartado' };
    comp.solicitarReactivarProducto(prodApartadoManual);
    expect(comp.confirmandoReactivarId).toBe('p3');

    // Producto vinculado a un pedido activo bloquea reactivación y eliminación
    comp.productosConPedidoIds.add('p4');
    const prodConPedido = { _id: 'p4', nombre: 'Bolso Artesanal', estado: 'apartado' };
    comp.solicitarReactivarProducto(prodConPedido);
    expect(comp.confirmandoReactivarId).toBe('');
    expect(comp.error).toContain('vinculado a un pedido');
  });

  it('should normalize public storefront contact links, handle image fallbacks, and compute seller profile preview data', () => {
    const catFixture = TestBed.createComponent(CatalogoPublico);
    const catComp = catFixture.componentInstance;

    expect(catComp.obtenerEnlaceCanal('+504 9988-7766', 'whatsapp')).toBe('https://wa.me/50499887766');
    expect(catComp.obtenerEnlaceCanal('instagram.com/mitienda')).toBe('https://instagram.com/mitienda');
    expect(catComp.obtenerEnlaceCanal('https://tiktok.com/@mitienda')).toBe('https://tiktok.com/@mitienda');

    const itemFoto = { _id: 'c1', codigo: 'SKU-10', nombre: 'Lámpara LED', foto: 'https://invalid.example/item.jpg' };
    expect(catComp.tieneFotoValida(itemFoto)).toBe(true);
    catComp.marcarErrorFoto(itemFoto);
    expect(catComp.tieneFotoValida(itemFoto)).toBe(false);

    const perfilFixture = TestBed.createComponent(PerfilVendedor);
    const perfilComp = perfilFixture.componentInstance;
    perfilComp.perfil = {
      ...perfilComp.perfil,
      nombrePublico: 'Estudio Lumina',
      descripcion: 'Artículos de hogar y oficina',
      whatsapp: '+504 9988-7766',
      enlaceLive: 'https://instagram.com/lumina/live',
      instagram: 'https://instagram.com/lumina',
      facebook: '',
      tiktok: '',
    };
    expect(perfilComp.obtenerInicialesTienda()).toBe('EL');
    expect(perfilComp.contarCanalesActivos()).toBe(3);
  });

  it('should render Bienvenida with trust line, 4-card cap + expand toggle, accessible FAQ accordion, and no unaccredited photos', () => {
    const fixture = TestBed.createComponent(Bienvenida);
    const comp = fixture.componentInstance;
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Lo que puedes hacer hoy en MIO');
    expect(el.textContent).toContain('Todo lo que ves aquí ya funciona');
    expect(el.textContent).toContain('Sin comisiones por venta');
    expect(el.querySelectorAll('.func-card').length).toBe(8);
    expect(el.querySelector('img[src*="/imagens/"]')).toBeNull();

    const expandBtn = el.querySelector<HTMLButtonElement>('button[aria-controls="funcionalidades"]');
    expect(expandBtn?.getAttribute('aria-expanded')).toBe('false');
    comp.alternarFunciones();
    fixture.detectChanges();
    expect(expandBtn?.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelectorAll('.func-card').length).toBe(10);

    const faqBtns = el.querySelectorAll<HTMLButtonElement>('.faq__trigger');
    expect(faqBtns.length).toBeGreaterThanOrEqual(8);
    expect(faqBtns[0].getAttribute('aria-expanded')).toBe('false');
    faqBtns[0].click();
    fixture.detectChanges();
    expect(faqBtns[0].getAttribute('aria-expanded')).toBe('true');
    faqBtns[1].click();
    fixture.detectChanges();
    expect(faqBtns[0].getAttribute('aria-expanded')).toBe('false');
    expect(faqBtns[1].getAttribute('aria-expanded')).toBe('true');
  });

  it('should filter tutorials and FAQs in Ayuda by search query and category', () => {
    const fixture = TestBed.createComponent(Ayuda);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.articulos().length).toBe(comp.total);
    comp.consulta.set('apartar');
    expect(comp.articulos().some((a) => a.slug === 'comprador-apartar')).toBe(true);
    comp.elegirCategoria('live');
    expect(comp.articulos().every((a) => a.categoria === 'live')).toBe(true);
    comp.limpiar();
    expect(comp.articulos().length).toBe(comp.total);
  });

  it('should persist GuiaBienvenida progress and "No volver a mostrar" locally per user and role, distinguishing Cerrar', () => {
    localStorage.setItem('usuario', JSON.stringify({ _id: 'user-a', rol: 'vendedor' }));
    const guia = TestBed.inject(GuiaBienvenidaService);
    const fixture = TestBed.createComponent(GuiaBienvenida);

    guia.abrir('vendedor');
    fixture.detectChanges();

    expect(guia.abierta()).toBe(true);
    expect(guia.hechos()).toBe(0);
    guia.marcar('perfil', true);
    expect(guia.hechos()).toBe(1);

    // "Cerrar" closes without setting noVolverAMostrar
    guia.cerrar();
    expect(guia.abierta()).toBe(false);
    expect(guia.noVolverAMostrar()).toBe(false);

    // "No volver a mostrar" persists for user-a + vendedor
    guia.abrir('vendedor');
    guia.noMostrarMas();
    expect(guia.abierta()).toBe(false);
    expect(guia.noVolverAMostrar()).toBe(true);

    // Different role for same user keeps its own preference
    guia.sincronizar('cliente');
    expect(guia.noVolverAMostrar()).toBe(false);
    expect(guia.hechos()).toBe(0);

    // Different user keeps its own preference for vendedor
    localStorage.setItem('usuario', JSON.stringify({ _id: 'user-b', rol: 'vendedor' }));
    guia.sincronizar('vendedor');
    expect(guia.noVolverAMostrar()).toBe(false);
    expect(guia.hechos()).toBe(0);

    // Original user-a + vendedor retains persisted preference and progress
    localStorage.setItem('usuario', JSON.stringify({ _id: 'user-a', rol: 'vendedor' }));
    guia.sincronizar('vendedor');
    expect(guia.noVolverAMostrar()).toBe(true);
    expect(guia.hechos()).toBe(1);
  });

  it('should not render invasive GuiaBienvenida in Dashboard or InicioCliente, and should reopen from Ayuda with reserved video space', () => {
    const dashFixture = TestBed.createComponent(Dashboard);
    dashFixture.detectChanges();
    expect((dashFixture.nativeElement as HTMLElement).querySelector('mio-guia-bienvenida')).toBeNull();

    const buyerFixture = TestBed.createComponent(InicioCliente);
    buyerFixture.detectChanges();
    expect((buyerFixture.nativeElement as HTMLElement).querySelector('mio-guia-bienvenida')).toBeNull();

    localStorage.setItem('usuario', JSON.stringify({ _id: 'user-v1', rol: 'vendedor' }));
    const guia = TestBed.inject(GuiaBienvenidaService);
    guia.abrir('vendedor');
    guia.noMostrarMas();
    expect(guia.noVolverAMostrar()).toBe(true);
    expect(guia.abierta()).toBe(false);

    const ayudaFixture = TestBed.createComponent(Ayuda);
    ayudaFixture.detectChanges();
    const ayudaEl = ayudaFixture.nativeElement as HTMLElement;
    expect(ayudaEl.querySelector('video, iframe')).toBeNull();
    expect(ayudaEl.textContent).toContain('Video tutoriales');
    expect(ayudaEl.textContent).toContain('Próximamente');

    const reopenBtn = Array.from(ayudaEl.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Abrir guía de primeros pasos'),
    );
    expect(reopenBtn).toBeTruthy();
    reopenBtn!.click();
    expect(guia.abierta()).toBe(true);

    const guiaFixture = TestBed.createComponent(GuiaBienvenida);
    guiaFixture.detectChanges();
    const guiaEl = guiaFixture.nativeElement as HTMLElement;
    expect(guiaEl.querySelector('video, iframe')).toBeNull();
    expect(guiaEl.textContent).toContain('Video tutoriales');
    expect(guiaEl.textContent).toContain('Próximamente');
  });

  it('should isolate active Live in spotlight, filter agenda cleanly, and toggle form in Lives', () => {
    const fixture = TestBed.createComponent(Lives);
    const comp = fixture.componentInstance;

    comp.lives = [
      { _id: 'l1', nombre: 'Especial Nocturno', estado: 'activo', fecha: '2026-11-11T15:44:00Z' },
      { _id: 'l2', nombre: 'Lanzamiento Hogar', estado: 'programado', fecha: '2026-11-15T18:00:00Z' },
      { _id: 'l3', nombre: 'Venta de zapatos', estado: 'finalizado', fecha: '2026-11-09T01:56:00Z' },
    ];

    expect(comp.liveDestacado?._id).toBe('l1');
    expect(comp.livesAgenda.map((l) => l._id)).toEqual(['l2', 'l3']);
    expect(comp.obtenerEtiquetaEstado('finalizado')).toBe('Finalizado');
    expect(comp.obtenerEtiquetaEstado('activo')).toBe('EN VIVO');

    comp.filtroEstado = 'proximos';
    expect(comp.livesAgenda.map((l) => l._id)).toEqual(['l2']);

    comp.filtroEstado = 'historial';
    expect(comp.livesAgenda.map((l) => l._id)).toEqual(['l3']);

    comp.abrirFormularioNuevo();
    expect(comp.formularioAbierto).toBe(true);
    comp.cerrarFormulario();
    expect(comp.formularioAbierto).toBe(false);
  });

  it('should format phones, generate WhatsApp URLs, filter accent-insensitively, and sort in Clientes', () => {
    const fixture = TestBed.createComponent(Clientes);
    const comp = fixture.componentInstance;

    comp.clientes = [
      { _id: 'c1', nombre: 'RAMIRO', telefono: '' },
      { _id: 'c2', nombre: 'José López', telefono: '99887766' },
      { _id: 'c3', nombre: 'bryan', telefono: '022622' },
    ];
    comp.filtrarClientes();

    expect(comp.totalConWhatsappValido).toBe(1);
    expect(comp.totalContactoPendiente).toBe(2);

    expect(comp.telefonoFormateado('99887766')).toBe('9988-7766');
    expect(comp.whatsappUrl('99887766')).toBe('https://wa.me/50499887766');
    expect(comp.whatsappUrl('022622')).toBeNull();

    // Accent-insensitive search
    comp.filtroBusqueda = 'jose';
    comp.filtrarClientes();
    expect(comp.clientesFiltrados.map((c) => c._id)).toEqual(['c2']);

    // Digit-only phone search
    comp.filtroBusqueda = '9988-77';
    comp.filtrarClientes();
    expect(comp.clientesFiltrados.map((c) => c._id)).toEqual(['c2']);

    // Sort asc -> bryan, José López, RAMIRO
    comp.limpiarBusqueda();
    comp.alternarOrden();
    expect(comp.clientesFiltrados.map((c) => c._id)).toEqual(['c3', 'c2', 'c1']);
  });

  it('should paginate lists safely with clamping and handle Orders KPI filters & ObjectId fallback', () => {
    const items = Array.from({ length: 14 }, (_, i) => i + 1);
    const p1 = paginarLista(items, 1, 10);
    expect(p1.totalPaginas).toBe(2);
    expect(p1.itemsPagina.length).toBe(10);

    // Clamping out-of-range page (e.g. after deleting last item on page 3)
    const clamped = paginarLista(items, 5, 10);
    expect(clamped.paginaSegura).toBe(2);
    expect(clamped.itemsPagina).toEqual([11, 12, 13, 14]);

    const fixture = TestBed.createComponent(Pedidos);
    const comp = fixture.componentInstance;
    comp.clientes = [{ _id: 'cl1', nombre: 'Melissa Ochoa' }];
    comp.pedidos = Array.from({ length: 14 }, (_, i) => ({
      _id: `o${i + 1}`,
      clienteId: i === 5 ? '6a2f64c88b2995288647ee1c' : 'cl1',
      producto: `Producto ${i + 1}`,
      cantidad: 1,
      precio: 100,
      estadoPago: i < 12 ? 'pendiente' : 'pagado',
      estadoEntrega: i < 13 ? 'pendiente' : 'entregado',
    }));
    comp.filtrarPedidos(true);

    expect(comp.pedidosPaginados.length).toBe(10);
    expect(comp.obtenerNombreCliente('6a2f64c88b2995288647ee1c')).toBe('Cliente sin registro');
    expect(comp.esClienteSinRegistro('6a2f64c88b2995288647ee1c')).toBe(true);

    comp.paginaActual = 2;
    expect(comp.pedidosPaginados.length).toBe(3);

    // Filtering resets to page 1
    comp.seleccionarKpiOperativo('por-cobrar');
    expect(comp.paginaActual).toBe(1);
    expect(comp.pedidosFiltrados.length).toBe(12);
    expect(comp.pedidosPaginados.length).toBe(10);
  });

  it('should display server balances and Live series while preserving pending queues and WhatsApp links', () => {
    const fixture = TestBed.createComponent(Dashboard);
    const comp = fixture.componentInstance;

    const ahora = Date.now();
    const hace3Dias = new Date(ahora - 72 * 3_600_000).toISOString();
    const hace1Hora = new Date(ahora - 1 * 3_600_000).toISOString();
    const hace40Dias = new Date(ahora - 40 * 86_400_000).toISOString();

    comp.clientes = [
      { _id: 'c1', nombre: 'melissa ochoa', telefono: '99884478' },
      { _id: 'c2', nombre: 'josefina', telefono: '022622' },
    ];
    comp.lives = [
      { _id: 'l1', nombre: 'Feria juniana', estado: 'activo', fecha: hace1Hora, updatedAt: hace1Hora },
      { _id: 'l2', nombre: 'Domingo 21', estado: 'finalizado', fecha: hace3Dias },
    ];
    comp.liveActivo = comp.lives[0];
    comp.pedidos = [
      { _id: 'p1', clienteId: 'c1', liveId: 'l2', producto: 'florero', cantidad: 1, precio: 400, estadoPago: 'pendiente', estadoEntrega: 'pendiente', createdAt: hace3Dias },
      { _id: 'p2', clienteId: 'c2', liveId: 'l1', producto: 'Sabanas', cantidad: 1, precio: 600, estadoPago: 'pagado', estadoEntrega: 'pendiente', createdAt: hace1Hora },
      { _id: 'p3', clienteId: '6a2f64c88b2995288647ee1c', liveId: 'l2', producto: 'Bolsa', cantidad: 1, precio: 500, estadoPago: 'pagado', estadoEntrega: 'entregado', createdAt: hace40Dias },
    ];
    comp.pedidos.forEach(p => p.totalImporte = p.precio);
    const indicadores = {
      resumen: { totalPedidos: 3, totalVendido: 1500, totalPagado: 1100, totalPendientePago: 400, totalPendienteEntrega: 2 },
      balances: {
        todo: { total: 1500, cobrado: 1100, porCobrar: 400, porcentaje: 73, cantidad: 3 },
        semana: { total: 1000, cantidad: 2 },
      },
      comparativa: [
        { id: 'l1', nombre: 'Feria juniana', totalVendido: 600, totalPedidos: 1, fecha: hace1Hora },
        { id: 'l2', nombre: 'Domingo 21', totalVendido: 900, totalPedidos: 2, fecha: hace3Dias },
      ], topLiveId: 'l2', topArticulo: 'Sabanas', topClienteId: 'c1',
    };
    const consulta = vi.spyOn(TestBed.inject(ResumenService), 'obtenerIndicadores').mockReturnValue(of(indicadores));
    comp.calcularMetricas();
    expect(consulta).toHaveBeenCalledOnce();
    consulta.mockRestore();

    // All-time balance
    expect(comp.balance.total).toBe(1500);
    expect(comp.balance.cobrado).toBe(1100);
    expect(comp.balance.porCobrar).toBe(400);
    expect(comp.balance.porcentaje).toBe(73);

    // Period filter ("7 días") excludes 40-day-old order
    comp.cambiarPeriodo('semana');
    expect(comp.balance.total).toBe(1000);
    expect(comp.balance.cantidad).toBe(2);

    // Pending queues & urgency
    expect(comp.pendientesCobro.map((p) => p._id)).toEqual(['p1']);
    expect(comp.pendientesEntrega.map((p) => p._id)).toEqual(['p1', 'p2']);
    expect(comp.esUrgente(comp.pedidos[0])).toBe(true);
    expect(comp.siguientePaso?.tipo).toBe('cobro');
    expect(comp.siguientePaso?.texto).toContain('más de 48 h');

    // WhatsApp link + ObjectId fallback
    expect(comp.whatsappUrl(comp.pedidos[0], 'cobro')).toContain('https://wa.me/50499884478?text=');
    expect(comp.whatsappUrl(comp.pedidos[1], 'entrega')).toBeNull();
    expect(comp.obtenerNombreCliente('6a2f64c88b2995288647ee1c')).toBe('Cliente sin registro');

    // Live active metrics & series
    expect(comp.estadisticasLiveActivo?.ventas).toBe(600);
    expect(comp.estadisticasLiveActivo?.pedidos).toBe(1);
    expect(comp.serieLives.length).toBe(2);
  });

  it('should disable GO LIVE and highlight Programar Live when no scheduled Live exists, and mute topbar Live activo when inactive', async () => {
    const dashFixture = TestBed.createComponent(Dashboard);
    const dashComp = dashFixture.componentInstance;
    vi.spyOn(dashComp, 'ngOnInit').mockImplementation(() => {});
    dashComp.cargando = false;
    dashComp.liveActivo = null;
    dashComp.lives = [];
    dashFixture.detectChanges();

    const dashEl = dashFixture.nativeElement as HTMLElement;
    const goLiveBtn = Array.from(dashEl.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('GO LIVE'),
    );
    const programarLink = Array.from(dashEl.querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Programar Live'),
    );
    expect(dashEl.textContent).toContain('Aún no tienes eventos Live listos');
    expect(goLiveBtn?.disabled).toBe(true);
    expect(goLiveBtn?.classList.contains('btn-go-live')).toBe(false);
    expect(programarLink?.classList.contains('btn-primary')).toBe(true);

    // With a scheduled Live selected, GO LIVE turns red and enabled
    const dashFixture2 = TestBed.createComponent(Dashboard);
    const dashComp2 = dashFixture2.componentInstance;
    vi.spyOn(dashComp2, 'ngOnInit').mockImplementation(() => {});
    dashComp2.cargando = false;
    dashComp2.liveActivo = null;
    dashComp2.lives = [{ _id: 'l1', nombre: 'Live Sábado', estado: 'programado', fecha: '2026-12-10T18:00:00Z' }];
    dashFixture2.detectChanges();
    await dashFixture2.whenStable();
    dashComp2.liveSeleccionadoId = 'l1';
    dashFixture2.changeDetectorRef.markForCheck();
    dashFixture2.detectChanges(false);
    const dashEl2 = dashFixture2.nativeElement as HTMLElement;
    const goLiveBtn2 = Array.from(dashEl2.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('GO LIVE'),
    );
    const programarLink2 = Array.from(dashEl2.querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Programar Live'),
    );
    expect(goLiveBtn2?.disabled).toBe(false);
    expect(goLiveBtn2?.classList.contains('btn-go-live')).toBe(true);
    expect(programarLink2?.classList.contains('btn-secondary')).toBe(true);

    // Topbar "Live activo" is muted when no Live is active
    localStorage.setItem('token', 'token-vendedor');
    localStorage.setItem('usuario', JSON.stringify({ _id: 'v1', nombre: 'Tienda Test', rol: 'vendedor' }));
    const router = TestBed.inject(Router);
    const appFixture = TestBed.createComponent(App);
    await router.navigateByUrl('/dashboard');
    appFixture.detectChanges();
    const appEl = appFixture.nativeElement as HTMLElement;
    const topbarLive = appEl.querySelector('.workspace-topbar__end a[href="/live-activo"]');
    expect(topbarLive?.classList.contains('topbar-action--live-off')).toBe(true);
    expect(topbarLive?.querySelector('.live-dot')?.classList.contains('live-dot--off')).toBe(true);
  });
});
