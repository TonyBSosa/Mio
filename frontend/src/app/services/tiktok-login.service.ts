import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService, AuthResponse } from './auth.service';
@Injectable({providedIn:'root'})
export class TikTokLoginService {
  private http=inject(HttpClient);
  private auth=inject(AuthService);
  private api=environment.apiUrl+'/auth/tiktok';
  status(){return this.http.get<{enabled:boolean}>(this.api+'/status');}
  async login(volver:string):Promise<string> {
    // Abrir sin await conserva el gesto del usuario y evita bloqueo de popups.
    const popup=window.open('about:blank','_blank','popup,width=520,height=720');
    if(!popup) throw new Error('Permite la ventana de TikTok para continuar.');
    let cleanup=()=>{};
    try {
      const begin=await firstValueFrom(this.http.post<{id:string;secret:string;url:string;publicOrigin:string}>(this.api+'/begin',{volver}));
      const proof=await new Promise<string>((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('La autenticación venció. Intenta nuevamente.')),300000);
        const closed=setInterval(()=>{if(popup.closed) reject(new Error('Se cerró la ventana de TikTok.'));},500);
        const receive=(event:MessageEvent)=>{
          if(!this.acceptMessage(event,popup,begin.publicOrigin,begin.id)) return;
          if(event.data.error || typeof event.data.proof!=='string') reject(new Error('TikTok no autorizó el acceso.'));
          else resolve(event.data.proof);
        };
        cleanup=()=>{clearTimeout(timer);clearInterval(closed);window.removeEventListener('message',receive);};
        window.addEventListener('message',receive);
        popup.location.href=begin.url;
      });
      cleanup();
      const result=await firstValueFrom(this.http.post<AuthResponse & {volver:string}>(this.api+'/complete',{id:begin.id,secret:begin.secret,proof}));
      const {volver:destination,...session}=result;
      if(!session.token) throw new Error('No se pudo iniciar sesión.');
      this.auth.guardarSesion(session);
      return destination;
    } finally {cleanup();popup.close();}
  }
  acceptMessage(event:MessageEvent,popup:Window,origin:string,id:string):boolean {
    return event.origin===origin && event.source===popup && event.data?.type==='mio-tiktok' && event.data.id===id;
  }
}
