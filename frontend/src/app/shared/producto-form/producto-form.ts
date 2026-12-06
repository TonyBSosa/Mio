import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

export const productoVacio = () => ({
  codigo: '',
  nombre: '',
  descripcion: '',
  categoria: '',
  foto: '',
  precio: 0,
  estado: 'activo',
});

/** Mismos campos para catálogo y Cabina; las reglas comerciales viven en la API. */
@Component({
  selector: 'mio-producto-form',
  imports: [FormsModule],
  templateUrl: './producto-form.html',
  styleUrl: './producto-form.css',
})
export class ProductoForm {
  @Input() producto = productoVacio();
  @Input() categorias: string[] = [];
  @Input() cargando = false;
  @Input() disponibilidadBloqueada = false;
  @Input() etiquetaGuardar = 'Guardar producto';
  @Output() guardar = new EventEmitter<void>();
  @Output() cancelar = new EventEmitter<void>();
  private fotosConError = new Set<string>();
  tieneFotoValida(item: { foto: string }) {
    return !!item.foto?.trim() && !this.fotosConError.has(item.foto);
  }
  marcarErrorFoto(item: { foto: string }) {
    this.fotosConError.add(item.foto);
  }
  alCambiarUrlFoto() {
    this.fotosConError.delete(this.producto.foto);
  }
}
