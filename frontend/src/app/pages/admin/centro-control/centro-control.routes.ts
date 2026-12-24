import { Routes } from '@angular/router';
import { CentroControlShell } from './centro-control-shell';

const pending = (sectionId: string) => () =>
  import('./subseccion-pendiente/subseccion-pendiente').then((m) => m.SubseccionPendiente);

export const CENTRO_CONTROL_ROUTES: Routes = [
  {
    path: '',
    component: CentroControlShell,
    children: [
      { path: '', redirectTo: 'resumen', pathMatch: 'full' },
      {
        path: 'resumen',
        loadComponent: () => import('./resumen/resumen-ejecutivo').then((m) => m.ResumenEjecutivo),
        title: 'Resumen ejecutivo · Centro de control | MIO',
      },
      {
        path: 'en-vivo',
        loadComponent: () => import('./en-vivo/monitoreo-vivo').then((m) => m.MonitoreoVivo),
        title: 'Monitoreo en vivo | MIO',
      },
      {
        path: 'transmisiones',
        loadComponent: () => import('./transmisiones/transmisiones-live').then((m) => m.TransmisionesLive),
        title: 'Transmisiones LIVE | MIO',
      },
      {
        path: 'infraestructura',
        loadComponent: () => import('./infraestructura/infraestructura-panel').then((m) => m.InfraestructuraPanel),
        title: 'Infraestructura y proveedores | MIO',
      },
      {
        path: 'capacidad',
        loadComponent: () => import('./capacidad/capacidad-panel').then((m) => m.CapacidadPanel),
        title: 'Capacidad operativa | MIO',
      },
      {
        path: 'costos',
        loadComponent: () => import('./costos/costos-panel').then((m) => m.CostosPanel),
        title: 'Costos y consumo | MIO',
      },
      {
        path: 'rentabilidad',
        loadComponent: () => import('./rentabilidad/rentabilidad-panel').then((m) => m.RentabilidadPanel),
        title: 'Rentabilidad | MIO',
      },
      {
        path: 'crecimiento',
        loadComponent: () => import('./crecimiento/crecimiento-panel').then((m) => m.CrecimientoPanel),
        title: 'Crecimiento | MIO',
      },
      {
        path: 'incidencias',
        loadComponent: () => import('./incidencias/incidencias-panel').then((m) => m.IncidenciasPanel),
        title: 'Incidencias | MIO',
      },
      {
        path: 'alertas',
        loadComponent: () => import('./alertas/alertas-panel').then((m) => m.AlertasPanel),
        title: 'Alertas | MIO',
      },
      {
        path: 'configuracion',
        loadComponent: () => import('./configuracion/configuracion-panel').then((m) => m.ConfiguracionPanel),
        title: 'Historial y retención | MIO',
      },
    ],
  },
];
