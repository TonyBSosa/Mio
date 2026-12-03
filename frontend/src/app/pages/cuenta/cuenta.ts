import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService, PerfilUsuario } from '../../services/auth.service';
import { TikTokLoginService } from '../../services/tiktok-login.service';
import { AccountPolicyService } from '../../services/account-policy.service';
@Component({
  selector: 'app-cuenta', imports: [FormsModule],
  template: `@if (policy.enabled()) { <section aria-labelledby="cuenta-titulo">
    <h1 id="cuenta-titulo">Roles y vinculación de mi cuenta</h1>
    @if (usuario(); as u) {
      <p>{{ u.nombre }} · Rol activo: {{ u.rol }}</p>
      <p>Compras y ventas conservan la misma cuenta y su historial.</p>
      @if (u.authenticationMode === 'external') { <p>Para habilitar otro rol, inicia sesión con TikTok en los últimos cinco minutos y autoriza el cambio.</p> }
      <form (ngSubmit)="cambiar()">
        <label for="rol-cuenta">Usar MIO como</label>
        <select id="rol-cuenta" name="rol" [(ngModel)]="rol" [disabled]="ocupado()">
          <option value="cliente">Comprador</option><option value="vendedor">Vendedor</option>
        </select>
        <label for="clave-cuenta">Contraseña actual (para habilitar otro rol o vincular TikTok)</label>
        <input id="clave-cuenta" name="password" type="password" autocomplete="current-password" [(ngModel)]="password" [disabled]="ocupado()">
        <label><input type="checkbox" name="confirmar" [(ngModel)]="confirmar" [disabled]="ocupado()"> Autorizo habilitar el rol seleccionado en mi cuenta</label>
        <button type="submit" [disabled]="ocupado()">Cambiar rol</button>
      </form>
      <h2>Vincular TikTok</h2>
      <p>Inicia sesión con tu correo y contraseña antes de vincular. Una cuenta TikTok registrada en otra cuenta no se puede trasladar.</p>
      <label><input type="checkbox" [(ngModel)]="autorizar" [disabled]="ocupado()"> Autorizo vincular la cuenta TikTok que seleccione a esta cuenta MIO</label>
      <button type="button" (click)="vincular()" [disabled]="ocupado() || !oauth() || !autorizar || !password">Vincular TikTok con OAuth</button>
      @if (!oauth()) { <p>TikTok OAuth está deshabilitado en este entorno.</p> }
    }
    <p role="status" aria-live="polite">{{ mensaje() }}</p>
  </section> }`,
})
export class Cuenta {
  readonly policy = inject(AccountPolicyService);
  private auth = inject(AuthService);
  private tiktok = inject(TikTokLoginService);
  usuario = signal<PerfilUsuario | null>(null);
  ocupado = signal(false); oauth = signal(false); mensaje = signal('');
  rol = 'cliente'; password = ''; confirmar = false; autorizar = false;
  constructor() {
    this.auth.obtenerPerfil().subscribe({next:u=>this.usuario.set(u),error:()=>this.mensaje.set('No se pudo cargar la cuenta.')});
    this.tiktok.status().subscribe({next:s=>this.oauth.set(s.enabled),error:()=>this.oauth.set(false)});
  }
  async cambiar() {
    if(!this.policy.enabled() || this.ocupado()) return;
    this.ocupado.set(true); this.mensaje.set('');
    try {
      const u = await firstValueFrom(this.auth.cambiarRol(this.rol,this.password,this.confirmar));
      this.auth.guardarSesion({...u,token:this.auth.getToken() || undefined});
      this.usuario.set(u); this.auth.redirigirPorRol();
    } catch {this.mensaje.set('No se pudo cambiar el rol. Revisa la autorización y tu contraseña.');}
    finally {this.password='';this.confirmar=false;this.ocupado.set(false);}
  }
  async vincular() {
    if(!this.policy.enabled() || this.ocupado() || !this.autorizar || !this.password || !this.oauth()) return;
    this.ocupado.set(true); this.mensaje.set('');
    try {await this.tiktok.link(this.password,this.autorizar);this.mensaje.set('TikTok vinculado a tu cuenta.');}
    catch {this.mensaje.set('No se pudo vincular TikTok. Verifica tu sesión local y la titularidad de la cuenta.');}
    finally {this.password='';this.autorizar=false;this.ocupado.set(false);}
  }
}
