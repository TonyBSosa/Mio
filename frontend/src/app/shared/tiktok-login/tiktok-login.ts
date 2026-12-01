import { Component, OnInit, ChangeDetectorRef, Input, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TikTokLoginService } from '../../services/tiktok-login.service';
import { AuthService } from '../../services/auth.service';
@Component({selector:'app-tiktok-login',template: `
  <button type="button" class="btn btn-secondary" [disabled]="!enabled || busy" (click)="login()" [attr.aria-busy]="busy">{{busy?'Conectando con TikTok…':'Continuar con TikTok'}}</button>
  @if(!enabled){<p role="status">TikTok no está habilitado en este entorno.</p>}
  @if(message){<p role="alert">{{message}}</p>}
`})
export class TikTokLogin implements OnInit {
  @Input() volver=''; enabled=false; busy=false; message='';
  private service=inject(TikTokLoginService); private router=inject(Router);
  private auth=inject(AuthService); private cd=inject(ChangeDetectorRef);
  ngOnInit(){this.service.status().subscribe({next:s=>{this.enabled=s.enabled;this.cd.markForCheck();},error:()=>{this.enabled=false;this.cd.markForCheck();}});}
  async login(){
    if(!this.enabled||this.busy) return;
    this.busy=true;this.message='';
    try {const destination=await this.service.login(this.volver);if(destination) await this.router.navigateByUrl(destination);else this.auth.redirigirPorRol();}
    catch(e){this.message=e instanceof Error?e.message:'No se pudo iniciar sesión con TikTok.';}
    finally{this.busy=false;this.cd.markForCheck();}
  }
}
