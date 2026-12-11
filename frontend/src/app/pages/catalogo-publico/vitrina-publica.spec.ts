import { BuyerLiveLinkService } from '../../services/buyer-live-link.service';
import { of as buyerLinkOf } from 'rxjs';
import { TikTokLoginService } from '../../services/tiktok-login.service';
import { of as oauthOf } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CatalogoPublico } from './catalogo-publico';
import { CatalogoPublicoService } from '../../services/catalogo-publico.service';
import { SolicitudApartadoService } from '../../services/solicitud-apartado.service';
import { AuthService } from '../../services/auth.service';
import { CarritoService } from '../../services/carrito.service';
describe('Vitrina pública integrada',()=>{
  const p={_id:'p',nombre:'Pieza MIO',codigo:'BLUSA-01',precio:350,estado:'activo',permiteSolicitud:true,destacado:true,presentado:true};
  let response:any,api:any;
  beforeEach(()=>{
    response={perfil:{nombrePublico:'Tienda real del fixture',descripcion:'Descripción configurada'},productos:[p],lives:[],operacionLive:null,urlCanonica:'http://127.0.0.1:4207/catalogo/s'};
    api={obtenerCatalogo:vi.fn(()=>of(response))};
    TestBed.configureTestingModule({imports:[CatalogoPublico],providers:[{provide:BuyerLiveLinkService,useValue:{state:()=>buyerLinkOf({available:false,linked:false})}},{provide:TikTokLoginService,useValue:{status:()=>oauthOf({enabled:false})}},provideRouter([]),{provide:ActivatedRoute,useValue:{paramMap:of(convertToParamMap({vendedorId:'s'})),snapshot:{queryParamMap:convertToParamMap({})}}},
      {provide:CatalogoPublicoService,useValue:api},{provide:SolicitudApartadoService,useValue:{crear:vi.fn()}},
      {provide:AuthService,useValue:{getRol:()=>null,estaAutenticado:()=>false}}, {provide:CarritoService,useValue:{consultar:vi.fn(()=>of({vendedores:[]}))}}]});
  });
  function create(){const f=TestBed.createComponent(CatalogoPublico);f.detectChanges();return f;}
  it('sin LIVE mantiene tienda, catálogo, bolsa sin reserva y acceso a compras',()=>{const f=create();expect(f.nativeElement.textContent).toContain('Consultar mis compras');f.componentInstance.agregarBolsa(p);expect(f.componentInstance.bolsa.size).toBe(1);expect(f.componentInstance.solicitudesEnviadas.size).toBe(0);});
  it('catálogo oculto mantiene información y asistencia sin renderizar productos',()=>{response.productos=[];response.operacionLive={estado:'activo',source:'SIMULATED',catalogo:'oculto',canales:'chat',destacado:null};response.lives=[{nombre:'Ensayo',estado:'activo'}];const f=create();expect(f.nativeElement.textContent).toContain('catálogo está oculto');expect(f.nativeElement.querySelector('.producto-card')).toBeNull();expect(f.nativeElement.textContent).not.toContain('BLUSA-01');expect(f.nativeElement.textContent).toContain('SIMULADO');});
  it('solo chat impide iniciar solicitud en la interfaz',()=>{response.productos=[{...p,permiteSolicitud:false}];const f=create();f.componentInstance.solicitarApartado(response.productos[0]);expect(f.componentInstance.productoSolicitud).toBeNull();expect(f.nativeElement.textContent).not.toContain('Solicitar apartado');});
  it('distingue destacado de presentados anteriores sin inventar estadísticas',()=>{response.productos=[p,{...p,_id:'p2',nombre:'Otra pieza',codigo:'VT002',destacado:false}];const f=create();expect(f.nativeElement.textContent).toContain('EN PRESENTACIÓN');expect(f.nativeElement.textContent).toContain('Presentado anteriormente');expect(f.nativeElement.textContent).not.toContain('120 viendo');});
  it('pausa permanece distinta de finalización y no inventa enlaces LIVE',()=>{response.operacionLive={estado:'pausado',source:'SIMULATED',catalogo:'completo',canales:'chat'};const f=create();expect(f.nativeElement.textContent).toContain('PAUSADO');expect(f.nativeElement.textContent).not.toContain('Unirse al Live');});
  it('TikTok sigue desactivado y QR utiliza endpoint local sin terceros',()=>{const f=create();expect(f.componentInstance.qrUrl).toContain('/public/catalogo/s/qr');expect(f.nativeElement.textContent).toContain('TikTok no está habilitado');});
  it('recarga controlada utiliza respuesta nueva y no conserva productos ocultos',()=>{const f=create();response={...response,productos:[]};f.componentInstance.cargarCatalogo(true);expect(f.componentInstance.productosFiltrados.length).toBe(0);expect(f.componentInstance.cargando).toBe(false);});
  it('muestra Disponible, Apartado y Vendido con controles independientes de visibilidad',()=>{
    response.productos=[
      {...p,_id:'p-disp',nombre:'Disponible',codigo:'D-01',disponibilidad:'disponible',disponible:true,estado:'activo',permiteSolicitud:true},
      {...p,_id:'p-apt',nombre:'Apartado',codigo:'A-01',disponibilidad:'reservada',disponible:false,estado:'apartado',permiteSolicitud:false},
      {...p,_id:'p-vend',nombre:'Vendido',codigo:'V-01',disponibilidad:'vendida',disponible:false,estado:'vendido',permiteSolicitud:false},
    ];
    const f=create(),c=f.componentInstance;
    expect(f.nativeElement.textContent).toContain('Pieza apartada');
    expect(f.nativeElement.textContent).toContain('Pieza vendida');
    c.mostrarApartados=false;c.filtrarProductos();
    expect(c.productosFiltrados.map(x=>x._id)).toEqual(['p-disp','p-vend']);
    c.mostrarVendidos=false;c.filtrarProductos();
    expect(c.productosFiltrados.map(x=>x._id)).toEqual(['p-disp']);
  });
  it('renderiza solo una página y conserva el catálogo completo para buscar', async () => {
    response.productos=Array.from({length:300},(_,i)=>({...p,_id:'p'+i,nombre:'Prenda '+i}));
    const f=create(), c=f.componentInstance;
    expect(c.productos.length).toBe(300);
    expect(f.nativeElement.querySelectorAll('.product-card').length).toBe(12);
    await f.whenStable();
    const input=f.nativeElement.querySelector('#filtroProducto') as HTMLInputElement;
    input.value='Prenda 299';input.dispatchEvent(new Event('input'));
    await f.whenStable();
    expect(c.productosFiltrados.map(x=>x._id)).toEqual(['p299']);
    expect(c.paginaProductos).toBe(1);
    expect(f.nativeElement.querySelectorAll('.product-card').length).toBe(1);
  });
  it('la actualización silenciosa conserva la página y la limita si desaparecen artículos', () => {
    response.productos=Array.from({length:30},(_,i)=>({...p,_id:'p'+i}));
    const c=create().componentInstance;
    c.paginaProductos=2;c.cargarCatalogo(true);
    expect(c.paginaProductos).toBe(2);
    expect(c.paginacionProductos.itemsPagina[0]._id).toBe('p12');
    response={...response,productos:response.productos.slice(0,5)};c.cargarCatalogo(true);
    expect(c.paginaProductos).toBe(1);
    expect(c.paginacionProductos.itemsPagina.length).toBe(5);
  });
  it('el regreso a una pieza abre su página aunque esté después de las primeras doce', () => {
    response.productos=Array.from({length:30},(_,i)=>({...p,_id:'p'+i}));
    (TestBed.inject(ActivatedRoute).snapshot as any).queryParamMap=convertToParamMap({producto:'p25'});
    vi.spyOn(TestBed.inject(AuthService),'getRol').mockReturnValue('cliente');
    const f=create(),c=f.componentInstance;
    expect(c.productoSolicitud?._id).toBe('p25');
    expect(c.paginaProductos).toBe(3);
    expect(f.nativeElement.querySelector('#producto-p25')).toBeTruthy();
  });

});
