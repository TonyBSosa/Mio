import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { TikTokLoginService } from '../../../services/tiktok-login.service';
@Component({selector:'app-comprador-tiktok',imports:[FormsModule,RouterLink],template:`
  <section><h1>Vincular TikTok a mi cuenta de comprador</h1>
    <p>Conservas tu cuenta MIO, compras y configuraciones. Confirma tu contraseña local y autoriza la cuenta que selecciones en TikTok.</p>
    @if(disponible()) {
      <form (ngSubmit)="vincular()">
        <label>Contraseña actual <input name="password" type="password" autocomplete="current-password" [(ngModel)]="password" [disabled]="ocupado()" required></label>
        <label><input name="autorizar" type="checkbox" [(ngModel)]="autorizar" [disabled]="ocupado()"> Autorizo vincular la cuenta TikTok que seleccione a esta cuenta MIO.</label>
        <button type="submit" [disabled]="ocupado() || !autorizar || !password">Vincular con OAuth</button>
      </form>
    }
    <p role="status">{{mensaje()}}</p><a routerLink="/cliente/perfil">Volver a mi perfil</a>
  </section>`})
export class TikTokLink {
  private auth=inject(AuthService);private tiktok=inject(TikTokLoginService);
  disponible=signal(false);ocupado=signal(false);mensaje=signal('Comprobando disponibilidad…');
  password='';autorizar=false;
  constructor(){void this.cargar();}
  async cargar(){
    try{
      const [u,s]=await Promise.all([firstValueFrom(this.auth.obtenerPerfil()),firstValueFrom(this.tiktok.status())]);
      const allowed=u.rol==='cliente' && (u.roles||[u.rol]).every(r=>r==='cliente') && u.authenticationMode!=='external' && !!u.emailVerifiedAt && s.enabled && s.linkingEnabled===true;
      this.disponible.set(allowed);this.mensaje.set(allowed?'':'Requiere un comprador local con correo verificado y TikTok habilitado en staging.');
    }catch{this.mensaje.set('No se pudo habilitar la vinculación en este entorno.');}
  }
  async vincular(){
    if(!this.disponible()||this.ocupado()||!this.autorizar||!this.password)return;
    this.ocupado.set(true);this.mensaje.set('');
    try{await this.tiktok.link(this.password,this.autorizar);this.mensaje.set('TikTok vinculado. Tu cuenta MIO y su historial se conservan.');}
    catch{this.mensaje.set('No se pudo vincular. Revisa tu contraseña y que TikTok no pertenezca a otra cuenta.');}
    finally{this.password='';this.autorizar=false;this.ocupado.set(false);}
  }
}
