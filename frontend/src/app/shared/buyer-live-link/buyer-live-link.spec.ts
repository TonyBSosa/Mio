import {TestBed} from '@angular/core/testing';
import {of,throwError} from 'rxjs';
import {BuyerLiveLink} from './buyer-live-link';
import {BuyerLiveLinkService} from '../../services/buyer-live-link.service';
describe('Desafío comprador de LIVE',()=>{
 let api:any;
 beforeEach(()=>{api={state:vi.fn(()=>of({available:true,linked:false,source:'TIKTOK_CONTROLLED',challengeAvailable:true})),issue:vi.fn(()=>of({code:'MIO-'+'a'.repeat(32),expiresAt:new Date(Date.now()+180000).toISOString()}))};TestBed.configureTestingModule({imports:[BuyerLiveLink],providers:[{provide:BuyerLiveLinkService,useValue:api}]});});
 function create(){const f=TestBed.createComponent(BuyerLiveLink);f.componentRef.setInput('vendedorId','seller');f.detectChanges();return f;}
 it('etiqueta el ensayo y no pide ni envía identificadores de titularidad',()=>{const f=create();f.componentInstance.issue();f.detectChanges();expect(f.nativeElement.textContent).toContain('no acredita un ID Webcast real');expect(api.issue).toHaveBeenCalledWith('seller');expect(f.nativeElement.querySelector('code').textContent).toContain('MIO-');expect(f.nativeElement.querySelector('input')).toBeNull();});
 it('reutiliza el vínculo y actualiza compras sin emitir otro desafío',()=>{api.state.mockReturnValue(of({available:true,linked:true,source:'TIKTOK_CONTROLLED'}));const f=create(),verified=vi.fn();f.componentInstance.verified.subscribe(verified);f.componentInstance.refresh(true);expect(verified).toHaveBeenCalledOnce();expect(api.issue).not.toHaveBeenCalled();expect(f.componentInstance.code).toBe('');});
 it('muestra el error de contexto y no inventa un código',()=>{api.issue.mockReturnValue(throwError(()=>({error:{mensaje:'No hay un emisor único verificable'}})));const f=create();f.componentInstance.issue();f.detectChanges();expect(f.nativeElement.textContent).toContain('No hay un emisor único');expect(f.componentInstance.code).toBe('');});
 it('una coincidencia provisional no muestra reservas ni campos de username',()=>{api.state.mockReturnValue(of({available:true,linked:false,provisional:true,requiresReview:true,challengeAvailable:false}));const f=create();expect(f.nativeElement.textContent).toContain('coincidencia provisional');expect(f.nativeElement.querySelector('input')).toBeNull();expect(f.nativeElement.textContent).not.toContain('Publica este código');expect(api.issue).not.toHaveBeenCalled();});
 it('un vínculo existente se notifica automáticamente una vez, sin comprobación manual',()=>{api.state.mockReturnValue(of({available:true,linked:true}));const f=TestBed.createComponent(BuyerLiveLink),notify=vi.fn();f.componentInstance.verified.subscribe(notify);f.componentRef.setInput('vendedorId','seller');f.detectChanges();f.componentInstance.refresh();expect(notify).toHaveBeenCalledOnce();expect(api.issue).not.toHaveBeenCalled();});

});
