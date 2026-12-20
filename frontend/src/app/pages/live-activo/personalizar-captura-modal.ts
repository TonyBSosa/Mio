import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CabinaProduct, CabinaState } from '../../services/cabina.service';
import { ModalComponent } from '../../shared/ui/modal/modal';
import { formatearMontoEsHn } from '../../shared/utils/formato-comercial';

export type CatalogoScope = 'todos' | 'categorias' | 'manual';

export interface PersonalizarCapturaPayload {
  aceptacionLive: 'manual' | 'automatica';
  codigoSolo: boolean;
  productosIds: string[];
  catalogoScopeLive: CatalogoScope;
  categoriasLive: string[];
  guardarPreferencias: boolean;
}

@Component({
  selector: 'mio-personalizar-captura-modal',
  imports: [FormsModule, ModalComponent],
  templateUrl: './personalizar-captura-modal.html',
  styleUrl: './personalizar-captura-modal.css',
})
export class PersonalizarCapturaModal implements OnChanges {
  @Input() abierto = false;
  @Input() state?: CabinaState;
  @Input() busy = false;
  @Output() cerrar = new EventEmitter<void>();
  @Output() guardar = new EventEmitter<PersonalizarCapturaPayload>();

  scope: CatalogoScope = 'todos';
  aceptacionLive: 'manual' | 'automatica' = 'automatica';
  codigoSolo = false;
  guardarPreferencias = false;
  busqueda = '';
  categoriasSeleccionadas: Record<string, boolean> = {};
  productosSeleccionados: Record<string, boolean> = {};

  ngOnChanges(changes: SimpleChanges) {
    if ((changes['abierto'] && this.abierto) || (changes['state'] && this.abierto && !this.busqueda)) {
      this.sincronizarDesdeEstado();
    }
  }

  private sincronizarDesdeEstado() {
    const s = this.state;
    if (!s) return;
    this.aceptacionLive = s.politicaReservas?.aceptacionLive || 'automatica';
    this.codigoSolo = Boolean(s.config.codigoSolo);
    this.scope = s.politicaReservas?.catalogoScopeLive || 'todos';
    this.guardarPreferencias = false;
    this.busqueda = '';

    this.categoriasSeleccionadas = {};
    for (const cat of s.politicaReservas?.categoriasLive || []) {
      this.categoriasSeleccionadas[cat] = true;
    }

    this.productosSeleccionados = {};
    for (const id of s.config.productosIds || []) {
      this.productosSeleccionados[id] = true;
    }
  }

  get limite(): number {
    return this.state?.limiteCatalogoLive || 100;
  }

  get productosDisponibles(): CabinaProduct[] {
    return (this.state?.productosVendedor || []).filter((p) => p.disponible !== false);
  }

  get categoriasDisponibles(): { nombre: string; cantidad: number }[] {
    const counts = new Map<string, number>();
    for (const p of this.productosDisponibles) {
      const cat = (p.categoria || 'General').trim() || 'General';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([nombre, cantidad]) => ({ nombre, cantidad }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  get productosFiltrados(): CabinaProduct[] {
    const q = this.busqueda.trim().toLowerCase();
    const list = this.state?.productosVendedor || [];
    if (!q) return list;
    return list.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q) ||
        (p.categoria || '').toLowerCase().includes(q),
    );
  }

  get idsResultantes(): string[] {
    if (this.scope === 'todos') {
      return this.productosDisponibles.slice(0, this.limite).map((p) => p._id);
    }
    if (this.scope === 'categorias') {
      const activas = new Set(
        Object.keys(this.categoriasSeleccionadas).filter((k) => this.categoriasSeleccionadas[k]),
      );
      return this.productosDisponibles
        .filter((p) => activas.has((p.categoria || 'General').trim() || 'General'))
        .slice(0, this.limite)
        .map((p) => p._id);
    }
    return Object.keys(this.productosSeleccionados)
      .filter((id) => this.productosSeleccionados[id])
      .slice(0, this.limite);
  }

  get totalCoincidenciasSinTope(): number {
    if (this.scope === 'todos') {
      return Math.max(this.productosDisponibles.length, this.state?.totalElegibles || 0);
    }
    if (this.scope === 'categorias') {
      const activas = new Set(
        Object.keys(this.categoriasSeleccionadas).filter((k) => this.categoriasSeleccionadas[k]),
      );
      return this.productosDisponibles.filter((p) =>
        activas.has((p.categoria || 'General').trim() || 'General'),
      ).length;
    }
    return Object.keys(this.productosSeleccionados).filter((id) => this.productosSeleccionados[id]).length;
  }

  get excedeLimite(): boolean {
    return this.totalCoincidenciasSinTope > this.limite;
  }

  moneda(valor?: number): string {
    return formatearMontoEsHn(valor);
  }

  puedeSeleccionarMas(id: string): boolean {
    if (this.productosSeleccionados[id]) return true;
    return this.totalCoincidenciasSinTope < this.limite;
  }

  emitirGuardar() {
    if (this.busy) return;
    const categoriasLive = Object.keys(this.categoriasSeleccionadas).filter(
      (k) => this.categoriasSeleccionadas[k],
    );
    this.guardar.emit({
      aceptacionLive: this.aceptacionLive,
      codigoSolo: this.codigoSolo,
      productosIds: this.idsResultantes,
      catalogoScopeLive: this.scope,
      categoriasLive,
      guardarPreferencias: this.guardarPreferencias,
    });
  }
}
