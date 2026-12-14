import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { retornoPublicoSeguro } from './retorno-publico';
import { environment } from '../../environments/environment';
import { AuthService, AuthResponse } from './auth.service';
import { AceptacionLegalPayload } from '../legal/legal-metadata';
@Injectable({providedIn:'root'})
export class TikTokLoginService {
  private http=inject(HttpClient);
  private auth=inject(AuthService);
  private api=environment.apiUrl+'/auth/tiktok';
  status(){return this.http.get<{enabled:boolean;linkingEnabled?:boolean;registrationRoles?:('cliente'|'vendedor')[]}>(this.api+'/status');}
  async link(password:string, autorizar:boolean):Promise<void> {
    if (!autorizar) throw new Error('Autoriza la vinculación para continuar.');
    await this.login('', {password, autorizar});
  }
  async authorizeLiveProfile(autorizar:boolean):Promise<void> {
    if (!autorizar) throw new Error('Autoriza observar tu LIVE de TikTok.');
    await this.login('',undefined,undefined,true);
  }
  async login(volver:string, linking?:{password:string;autorizar:boolean}, registration?:AceptacionLegalPayload & {rol?:'cliente'|'vendedor'}, liveProfile=false):Promise<string> {
    // Abrir sin await conserva el gesto del usuario y evita bloqueo de popups.
    const popup=window.open('about:blank','_blank','popup,width=520,height=720');
    if(!popup) throw new Error('Permite la ventana de TikTok para continuar.');
    const prefix = liveProfile ? '/live-profile' : linking ? '/link' : '';
    const options = linking || liveProfile ? {headers:{Authorization:'Bearer '+this.auth.getToken()}} : {};
    let cleanup=()=>{};
    try {
      const begin=await firstValueFrom(this.http.post<{id:string;secret:string;url:string;publicOrigin:string}>(this.api+prefix+'/begin',liveProfile?{autorizar:true}:linking || {volver:retornoPublicoSeguro(volver),...registration},options));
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
      const result=await firstValueFrom(this.http.post<AuthResponse & {volver:string}>(this.api+prefix+'/complete',{id:begin.id,secret:begin.secret,proof},options));
      if (liveProfile) { if (result['profileAuthorized'] !== true) throw new Error('No se pudo autorizar el perfil TikTok vinculado.'); return ''; }
      if (linking) { if (result['linked'] !== true) throw new Error('No se pudo vincular TikTok.'); return ''; }
      const {volver:destination,...session}=result;
      if(!session.token) throw new Error('No se pudo iniciar sesión.');
      this.auth.guardarSesion(session);
      return session['rol'] === 'cliente' ? retornoPublicoSeguro(destination) : '';
    } finally {cleanup();popup.close();}
  }
  acceptMessage(event:MessageEvent,popup:Window,origin:string,id:string):boolean {
    return event.origin===origin && event.source===popup && event.data?.type==='mio-tiktok' && event.data.id===id;
  }
}
