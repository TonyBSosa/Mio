import { Component,Input,Output,EventEmitter,OnChanges,inject,ChangeDetectorRef,DestroyRef } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BuyerLiveLinkService,BuyerLinkState } from '../../services/buyer-live-link.service';
import { TikTokLogin } from '../tiktok-login/tiktok-login';
@Component({selector:'mio-buyer-live-link',imports:[DatePipe,TikTokLogin],template: `
 @if(state?.available){
  <section aria-label="Recuperar compras del LIVE">
   <h3>Mis compras del LIVE</h3>
   @if(state?.source === 'TIKTOK_CONTROLLED'){<p>Ensayo controlado: no acredita un ID Webcast real.</p>}
   @if(state?.requiresTikTok){<p>Inicia sesión con TikTok para localizar tus reservas, incluso después del LIVE.</p><app-tiktok-login [volver]="'/catalogo/' + vendedorId + '?compras=1'" />}
   @else {
    @if(state?.linked){<p role="status">Tus reservas verificadas están disponibles.</p>}
    @else if(state?.provisional){<p role="status">Se localizó una coincidencia provisional. La tienda debe verificar la titularidad antes de mostrar o gestionar compras.</p>}
    @else {<p>Tus reservas verificadas aparecerán automáticamente. Si faltan compras, solicita revisión a la tienda.</p>}
    <details><summary>¿Faltan compras? Revisión y verificación excepcional</summary>
     <p>La reserva sigue vigente hasta su vencimiento comercial aunque termine el plazo de recuperación automática. Consulta a la tienda para revisión asistida.</p>
     <button type="button" class="btn-secondary" [disabled]="busy" (click)="review()">Solicitar revisión a la tienda</button>
     @if(state?.challengeAvailable && !state?.linked){
      <button type="button" class="btn-secondary" [disabled]="busy" (click)="issue()">Verificar excepcionalmente en el LIVE</button>
      @if(code){<p>Publica este código desde tu cuenta TikTok:</p><code>{{code}}</code><p>Vence {{expiresAt | date:'shortTime'}}. Se comprobará automáticamente.</p>}
     }
    </details>
   }
   @if(message){<p role="status">{{message}}</p>}
   @if(error){<p role="alert">{{error}}</p>}
  </section>
 }
 `})
export class BuyerLiveLink implements OnChanges {
 @Input() vendedorId='';@Output() verified=new EventEmitter<void>();
 private api=inject(BuyerLiveLinkService);private cd=inject(ChangeDetectorRef);private destroy=inject(DestroyRef);
 private timer?:ReturnType<typeof setTimeout>;private notified=false;
 state?:BuyerLinkState;code='';expiresAt?:string;busy=false;error='';message='';
 constructor(){this.destroy.onDestroy(()=>clearTimeout(this.timer));}
 ngOnChanges(){clearTimeout(this.timer);this.notified=false;this.code='';this.error='';this.state=undefined;if(this.vendedorId)this.refresh();}
 refresh(notify=false){this.busy=true;this.api.state(this.vendedorId).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:s=>{this.state=s;this.busy=false;if(s.linked){this.code='';if(!this.notified||notify){this.notified=true;this.verified.emit();}}else if(this.code && Date.parse(this.expiresAt||'')>Date.now()){this.timer=setTimeout(()=>this.refresh(),3000);}this.cd.markForCheck();},error:()=>{this.state={available:false,linked:false};this.busy=false;this.cd.markForCheck();}});}
 issue(){if(this.busy)return;this.busy=true;this.error='';this.api.issue(this.vendedorId).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.busy=false;this.code=r.code||'';this.expiresAt=r.expiresAt;this.refresh();this.cd.markForCheck();},error:e=>{this.busy=false;this.error=e.error?.mensaje||'No se pudo emitir el desafío';this.cd.markForCheck();}});}
 review(){if(this.busy)return;this.busy=true;this.api.review(this.vendedorId).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:()=>{this.busy=false;this.message='Revisión solicitada. Contacta a la tienda para verificar tus compras.';this.cd.markForCheck();},error:()=>{this.busy=false;this.error='No se pudo solicitar revisión. Contacta a la tienda.';this.cd.markForCheck();}});}
}
