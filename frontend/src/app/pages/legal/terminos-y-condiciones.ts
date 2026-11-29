import { ViewportScroller } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LEGAL_DOCUMENT_META } from '../../legal/legal-metadata';

@Component({
  selector: 'app-terminos-y-condiciones',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './terminos-y-condiciones.html',
  styleUrl: './legal-page.css',
})
export class TerminosYCondiciones {
  readonly meta = LEGAL_DOCUMENT_META;

  constructor() {
    inject(ViewportScroller).setOffset([0, 88]);
  }

  readonly secciones = [
    { id: 'descripcion-finalidad', numero: '01', titulo: 'Descripción y finalidad de MIO' },
    { id: 'responsabilidades', numero: '02', titulo: 'Responsabilidades de vendedores y compradores' },
    { id: 'cuentas', numero: '03', titulo: 'Creación y administración de cuentas' },
    { id: 'productos-pedidos-reservas', numero: '04', titulo: 'Gestión de productos, pedidos y reservas' },
    { id: 'vencimiento-cancelacion', numero: '05', titulo: 'Vencimiento y cancelación de reservas' },
    { id: 'pagos-comprobantes', numero: '06', titulo: 'Pagos y comprobantes' },
    { id: 'envios-entregas', numero: '07', titulo: 'Envíos y entregas' },
    { id: 'uso-aceptable', numero: '08', titulo: 'Uso aceptable de la plataforma' },
    { id: 'disponibilidad', numero: '09', titulo: 'Disponibilidad del servicio' },
    { id: 'integraciones-externas', numero: '10', titulo: 'Integraciones con plataformas externas' },
    { id: 'suspension-eliminacion', numero: '11', titulo: 'Suspensión y eliminación de cuentas' },
    { id: 'canales-contacto', numero: '12', titulo: 'Canales de contacto' },
  ] as const;
}
