import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
@Component({
  selector: 'app-no-encontrado', standalone: true, imports: [RouterLink],
  template: `<section class="mio-empty-state" aria-labelledby="no-encontrado-title">
    <h1 id="no-encontrado-title">Página no encontrada</h1>
    <p>El enlace no existe o cambió. Comprueba la dirección o vuelve al inicio de MIO.</p>
    <a class="btn-primary" routerLink="/bienvenida">Volver al inicio</a>
  </section>`,
})
export class NoEncontrado {}
