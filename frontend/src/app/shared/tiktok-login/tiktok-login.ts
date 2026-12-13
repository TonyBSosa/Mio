import { Component, OnInit, ChangeDetectorRef, Input, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { construirAceptacionLegalActual } from '../../legal/legal-metadata';
import { TikTokLoginService } from '../../services/tiktok-login.service';
import { AuthService } from '../../services/auth.service';
@Component({selector:'app-tiktok-login',imports:[FormsModule,RouterLink],template: `
  @if(available || !hideWhenDisabled){
  @if(available){<label><input type="checkbox" [(ngModel)]="aceptar" [ngModelOptions]="{standalone:true}" [disabled]="busy"> Acepto los <a routerLink="/terminos-y-condiciones">términos</a> y la <a routerLink="/politica-de-privacidad">política de privacidad</a> para continuar con TikTok.</label>}
  <button type="button" class="btn btn-secondary" [disabled]="!available || busy || !aceptar" (click)="login()" [attr.aria-busy]="busy">{{busy?'Conectando con TikTok…':label}}</button>
  @if(!available){<p role="status">TikTok no está habilitado en este entorno.</p>}
  @if(message){<p role="alert">{{message}}</p>}
  }
`})
export class TikTokLogin implements OnInit {
  @Input() label='Continuar con TikTok';
  @Input() hideWhenDisabled=false;
  @Input() registrationRole?: 'cliente' | 'vendedor';
  @Input() volver=''; enabled=false; busy=false; message=''; aceptar=false;
  private registrationRoles: ('cliente'|'vendedor')[]=['cliente'];
  get available(){return this.enabled && (!this.registrationRole || this.registrationRoles.includes(this.registrationRole));}
  private service=inject(TikTokLoginService); private router=inject(Router);
  private auth=inject(AuthService); private cd=inject(ChangeDetectorRef);
  ngOnInit(){this.service.status().subscribe({next:s=>{this.enabled=s.enabled;this.registrationRoles=s.registrationRoles||['cliente'];this.cd.markForCheck();},error:()=>{this.enabled=false;this.cd.markForCheck();}});}
  async login(){
    if(!this.available||this.busy||!this.aceptar) return;
    this.busy=true;this.message='';
    try {const legal=construirAceptacionLegalActual();const registration=this.registrationRole?{...legal,rol:this.registrationRole}:legal;
      const destination=await this.service.login(this.volver,undefined,registration);if(destination) await this.router.navigateByUrl(destination);else this.auth.redirigirPorRol();}
    catch(e){this.message=e instanceof Error?e.message:'No se pudo iniciar sesión con TikTok.';}
    finally{this.busy=false;this.cd.markForCheck();}
  }
}
