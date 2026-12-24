import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export interface CabinaProduct {
  _id: string;
  nombre: string;
  codigo: string;
  precio: number;
  foto?: string;
  categoria?: string;
  disponibilidad?: string;
  disponible?: boolean;
}
export interface CabinaComment {
  processingTraceId?: string;
  id: string;
  content: string;
  username: string;
  nickname: string;
  receivedAt: string;
  sequence: number;
  tipo: string;
  source: 'SIMULATED' | 'TIKTOK_CONTROLLED' | 'TIKTOK_LIVE';
}
export interface CabinaReview {
  _id: string;
  username: string;
  content: string;
  tipo: string;
  motivo?: string;
  compradorConfirmadoEn?: string | null;
  aceptacionModo?: string;
  reclamableHasta?: string;
  productoContextoId?: string;
  productoId?: string;
  solicitudId?: string;
  pedidoId?: string;
  revisada: boolean;
  createdAt: string;
  estado?: string;
  producto?: string;
  codigo?: string;
  precio?: number;
  venceEn?: string;
}
export interface CabinaState {
  observationOnly?: boolean;
  reservationsEnabled?: boolean;
  profileRequired?: boolean;
  liveId: string;
  estadoLive: string;
  source: 'SIMULATED' | 'TIKTOK_CONTROLLED' | 'TIKTOK_LIVE';
  startedAt: string | null;
  externalCaptureAllowed?: boolean;
  revisionesIdentidad?: {_id:string;usernameAutenticado:string;usernameObservado?:string;producto?:string;codigo?:string;createdAt:string}[];
  politicaReservas?: {
    aceptacionLive: 'manual' | 'automatica';
    reclamacionHoras: number;
    codigoSoloLive?: boolean;
    catalogoScopeLive?: 'todos' | 'categorias' | 'manual';
    categoriasLive?: string[];
  };
  limiteCatalogoLive?: number;
  totalElegibles?: number;
  catalogoTruncado?: boolean;
  config: {
    handle?: string;
    providerMode?: 'simulated' | 'controlled' | 'tiktok';
    catalogo?: string;
    canales?: string;
    mostrarAgotados?: boolean;
    codigoSolo?: boolean;
    usarDestacado?: boolean;
    captura?: boolean;
    destacadoId?: string;
    productosIds?: string[];
  };
  connection: { provider: string; state: string; retries: number; errorCode?: string | null };
  stats: {
    comments: number;
    viewers: number;
    likes: number;
    likeEvents: number;
    gifts: number;
    followers: number;
    errors: number;
    solicitudes: number;
    reservas: number;
    reservadoCentavos: number;
  };
  comments: CabinaComment[];
  solicitudes: CabinaReview[];
  catalogo: CabinaProduct[];
  productosVendedor: CabinaProduct[];
}
@Injectable({ providedIn: 'root' })
export class CabinaService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private headers() {
    return { headers: new HttpHeaders({ Authorization: `Bearer ${this.auth.getToken()}` }) };
  }
  state(id: string) {
    return this.http.get<CabinaState>(`${environment.apiUrl}/cabina/${id}`, this.headers());
  }
  action(id: string, action: string, body = {}) {
    return this.http.post<CabinaState>(
      `${environment.apiUrl}/cabina/${id}/${action}`,
      body,
      this.headers(),
    );
  }
  config(id: string, body: object) {
    return this.http.patch<CabinaState>(
      `${environment.apiUrl}/cabina/${id}/config`,
      body,
      this.headers(),
    );
  }
  watch(
    id: string,
    update: (state: CabinaState) => void,
    failure: (message: string) => void,
  ): Socket {
    const socket = io(environment.apiUrl.replace(/\/api\/?$/, ''), {
      path: '/cabina-socket',
      transports: ['websocket'],
      auth: (cb) => cb({ token: this.auth.getToken() }),
      reconnectionAttempts: 3,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 8000,
      autoConnect: false,
    });
    socket.on('connect', () => {
      const subscription = this.auth.tokenRenovado.subscribe((token) => {
        socket.timeout(8000).emit('cabina:auth', { token }, (err: Error | null, ack?: { ok: boolean }) => {
          if ((err || !ack?.ok) && !subscription.closed) {
            socket.disconnect();
          }
        });
      });
      socket.once('disconnect', () => subscription.unsubscribe());
    });
    socket.on('connect', () =>
      socket
        .timeout(8000)
        .emit(
          'cabina:join',
          { liveId: id },
          (err: Error | null, ack: { ok: boolean; state?: CabinaState }) => {
            if (err || !ack?.ok || !ack.state) {
              failure('No se pudo recuperar la Cabina. Actualiza el estado.');
              socket.disconnect();
            } else update(ack.state);
          },
        ),
    );
    socket.on('cabina:state', update);
    socket.on('connect_error', () =>
      failure(
        'Conexión de eventos interrumpida; hasta 3 reintentos. La captura manual sigue disponible.',
      ),
    );
    socket.on('disconnect', () =>
      failure('Canal de eventos desconectado. Actualiza el estado antes de repetir acciones.'),
    );
    socket.connect();
    return socket;
  }
}
