import { Routes } from '@angular/router';
import { accesoRol } from './acceso-rol';
import { accesoCuenta } from './acceso-cuenta';
import { Login } from './pages/login/login';

export const routes: Routes = [
  { path: 'cuenta', loadComponent: () => import('./pages/cuenta/cuenta').then(m => m.Cuenta), canActivate: [accesoRol, accesoCuenta], data: {roles: ['cliente','vendedor','admin']} },
  {
    path: 'verificar-correo',
    loadComponent: () => import('./pages/verificacion/verificacion').then((m) => m.Verificacion),
  },
  {
    path: 'registro-pendiente',
    loadComponent: () => import('./pages/verificacion/verificacion').then((m) => m.Verificacion),
  },
  {
    path: 'recuperar',
    loadComponent: () => import('./pages/login/recuperar').then((m) => m.Recuperar),
  },
  { path: 'bienvenida', loadComponent: () => import('./pages/bienvenida/bienvenida').then(m => m.Bienvenida) },
  {
    path: 'ayuda',
    loadComponent: () => import('./pages/ayuda/ayuda').then((m) => m.Ayuda),
    title: 'Centro de ayuda | MIO',
  },
  {
    path: 'ayuda/:slug',
    loadComponent: () => import('./pages/ayuda/ayuda-articulo').then((m) => m.AyudaArticulo),
    title: 'Tutorial | Centro de ayuda MIO',
  },
  { path: 'tiendas', loadComponent: () => import('./pages/tiendas/tiendas').then(m => m.Tiendas), title: 'Tiendas | MIO' },
  { path: 'login', component: Login, title: 'Iniciar sesión | MIO' },
  {
    path: 'register',
    loadComponent: () => import('./pages/register/register').then((m) => m.Register),
  },
  {
    path: 'register-vendedor',
    loadComponent: () => import('./pages/register/register').then((m) => m.Register),
  },
  {
    path: 'register-cliente',
    loadComponent: () => import('./pages/register/register').then((m) => m.Register),
  },
  {
    path: 'terminos-y-condiciones',
    loadComponent: () =>
      import('./pages/legal/terminos-y-condiciones').then((m) => m.TerminosYCondiciones),
    title: 'Términos y condiciones | MIO',
  },
  {
    path: 'politica-de-privacidad',
    loadComponent: () =>
      import('./pages/legal/politica-de-privacidad').then((m) => m.PoliticaDePrivacidad),
    title: 'Política de privacidad | MIO',
  },
  {
    path: 'cliente/inicio',
    loadComponent: () =>
      import('./pages/cliente/inicio-cliente/inicio-cliente').then((m) => m.InicioCliente),
    canActivate: [accesoRol],
    data: { roles: ['cliente'] },
  },
  {
    path: 'cliente/perfil',
    loadComponent: () =>
      import('./pages/cliente/perfil-cliente/perfil-cliente').then((m) => m.PerfilCliente),
    canActivate: [accesoRol],
    data: { roles: ['cliente'] },
    title: 'Mi perfil | MIO',
  },
  {
    path: 'perfil-vendedor/tiktok',
    loadComponent: () => import('./pages/cliente/tiktok-link/tiktok-link').then(m => m.TikTokLink),
    canActivate: [accesoRol], data: { roles: ['vendedor'] },
  },
  {
    path: 'cliente/tiktok',
    loadComponent: () => import('./pages/cliente/tiktok-link/tiktok-link').then(m => m.TikTokLink),
    canActivate: [accesoRol], data: { roles: ['cliente'] },
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
    canActivate: [accesoRol],
    data: { roles: ['vendedor'] },
  },
  {
    path: 'live-activo',
    loadComponent: () => import('./pages/live-activo/live-activo').then((m) => m.LiveActivo),
    canActivate: [accesoRol],
    data: { roles: ['vendedor'] },
  },
  {
    path: 'perfil-vendedor',
    loadComponent: () =>
      import('./pages/perfil-vendedor/perfil-vendedor').then((m) => m.PerfilVendedor),
    canActivate: [accesoRol],
    data: { roles: ['vendedor'] },
  },
  {
    path: 'clientes',
    loadComponent: () => import('./pages/clientes/clientes').then((m) => m.Clientes),
    canActivate: [accesoRol],
    data: { roles: ['vendedor'] },
  },
  {
    path: 'lives',
    loadComponent: () => import('./pages/lives/lives').then((m) => m.Lives),
    canActivate: [accesoRol],
    data: { roles: ['vendedor'] },
  },
  {
    path: 'productos',
    loadComponent: () => import('./pages/productos/productos').then((m) => m.Productos),
    canActivate: [accesoRol],
    data: { roles: ['vendedor'] },
  },
  {
    path: 'pedidos',
    loadComponent: () => import('./pages/pedidos/pedidos').then((m) => m.Pedidos),
    canActivate: [accesoRol],
    data: { roles: ['vendedor'] },
  },
  {
    path: 'resumen',
    loadComponent: () => import('./pages/resumen/resumen').then((m) => m.Resumen),
    canActivate: [accesoRol],
    data: { roles: ['vendedor'] },
  },
  {
    path: 'admin/usuarios',
    loadComponent: () =>
      import('./pages/admin/usuarios/usuarios').then((m) => m.UsuariosAdmin),
    canActivate: [accesoRol],
    data: { roles: ['admin'] },
  },
  {
    path: 'admin/centro-control',
    loadChildren: () =>
      import('./pages/admin/centro-control/centro-control.routes').then((m) => m.CENTRO_CONTROL_ROUTES),
    canActivate: [accesoRol],
    data: { roles: ['admin'] },
  },
  {
    path: 'catalogo/:vendedorId',
    title: 'Vitrina pública | MIO',
    loadComponent: () =>
      import('./pages/catalogo-publico/catalogo-publico').then((m) => m.CatalogoPublico),
  },
  { path: '', redirectTo: 'bienvenida', pathMatch: 'full' },
  { path: '**', loadComponent: () => import('./pages/no-encontrado/no-encontrado').then(m => m.NoEncontrado), title: 'Página no encontrada | MIO' },
];
