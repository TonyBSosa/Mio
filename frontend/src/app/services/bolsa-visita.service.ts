import { Injectable } from '@angular/core';
// Solo referencias públicas de una visita. Sin precios, stock, pedidos, reservas
// ni persistencia localStorage. El backend sigue autorizando cada solicitud.
@Injectable({ providedIn: 'root' })
export class BolsaVisitaService {
  private tiendas = new Map<string, Set<string>>();
  deTienda(vendedorId: string) {
    if (!this.tiendas.has(vendedorId)) this.tiendas.set(vendedorId, new Set());
    return this.tiendas.get(vendedorId)!;
  }
}
