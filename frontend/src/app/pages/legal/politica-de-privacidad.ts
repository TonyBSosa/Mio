import { ViewportScroller } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LEGAL_DOCUMENT_META } from '../../legal/legal-metadata';

@Component({
  selector: 'app-politica-de-privacidad',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './politica-de-privacidad.html',
  styleUrl: './legal-page.css',
})
export class PoliticaDePrivacidad {
  readonly meta = LEGAL_DOCUMENT_META;

  constructor() {
    inject(ViewportScroller).setOffset([0, 88]);
  }

  readonly secciones = [
    { id: 'datos-recopilados', numero: '01', titulo: 'Datos personales recopilados' },
    { id: 'finalidad-tratamiento', numero: '02', titulo: 'Finalidad del tratamiento de datos' },
    { id: 'compradores-vendedores', numero: '03', titulo: 'Información de compradores y vendedores' },
    { id: 'pedidos-comprobantes', numero: '04', titulo: 'Información de pedidos y comprobantes' },
    { id: 'autenticacion-externa', numero: '05', titulo: 'Autenticación externa e integraciones con TikTok' },
    { id: 'cookies-almacenamiento', numero: '06', titulo: 'Uso de cookies y almacenamiento local' },
    { id: 'conservacion-eliminacion', numero: '07', titulo: 'Conservación y eliminación de datos' },
    { id: 'seguridad-informacion', numero: '08', titulo: 'Seguridad de la información' },
    { id: 'servicios-externos', numero: '09', titulo: 'Servicios externos utilizados' },
    { id: 'derechos-solicitudes', numero: '10', titulo: 'Solicitudes de acceso, rectificación y eliminación' },
    { id: 'canales-contacto', numero: '11', titulo: 'Canales de contacto' },
  ] as const;
}
