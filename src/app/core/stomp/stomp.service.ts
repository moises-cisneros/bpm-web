import { Inject, Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RxStomp } from '@stomp/rx-stomp';
import type { IMessage, RxStompConfig } from '@stomp/rx-stomp';
import SockJS from 'sockjs-client';
import { EMPTY, type Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { ProcessService } from '../../features/processes/services/process.service';

@Injectable({ providedIn: 'root' })
export class StompService {
  private readonly auth = inject(AuthService);
  private readonly tasks = inject(ProcessService);
  // Integración Dual: Control de Sockets configurado con backoff
  private readonly isBrowser: boolean;
  private readonly rxStomp = new RxStomp();
  private isActivated = false;

  /** Backoff exponencial: duplica el delay hasta el máximo en cada reconexion fallida. */
  private reconnectAttempts = 0;
  private readonly reconnectBaseMs = 5_000;
  private readonly reconnectMaxMs = 120_000;

  private get reconnectDelayMs(): number {
    // 5s, 10s, 20s, 40s, 80s, 120s (cap)
    return Math.min(
      this.reconnectBaseMs * Math.pow(2, this.reconnectAttempts),
      this.reconnectMaxMs,
    );
  }

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  connect(): void {
    if (!this.isBrowser) {
      return;
    }

    if (this.isActivated) {
      return;
    }

    const tokenFromSession = (() => {
      if (typeof localStorage === 'undefined') {
        return null;
      }

      const raw = localStorage.getItem('auth_session');
      if (!raw) {
        return null;
      }

      try {
        const parsed = JSON.parse(raw) as { token?: unknown };
        return typeof parsed.token === 'string' ? parsed.token : null;
      } catch {
        return null;
      }
    })();

    const token = this.auth.getToken()
      ?? tokenFromSession
      ?? (typeof localStorage !== 'undefined' ? localStorage.getItem('auth_token') : null);
    if (!token) {
      return;
    }

    const config: RxStompConfig = {
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      heartbeatIncoming: 0,
      heartbeatOutgoing: 20000,
      // Backoff exponencial: el delay se actualiza en beforeConnect antes de cada intento.
      // RxStomp lee reconnectDelay en cada ciclo de reconexion, por lo que reasignarlo
      // via reconfigure() no es necesario: usamos beforeConnect para mutar el config.
      reconnectDelay: this.reconnectDelayMs,
      beforeConnect: () => {
        // Incrementar contador ANTES del intento; se resetea en connected$.
        this.reconnectAttempts++;
        // Mutar el delay para el proximo ciclo de reconexion.
        this.rxStomp.configure({ reconnectDelay: this.reconnectDelayMs });
        return Promise.resolve();
      },
    };

    this.rxStomp.configure(config);
    this.rxStomp.activate();
    this.rxStomp.connected$.subscribe(() => {
      // Resetear backoff al conectar exitosamente.
      this.reconnectAttempts = 0;
      this.rxStomp.configure({ reconnectDelay: this.reconnectBaseMs });
    });
    this.isActivated = true;
  }

  watch(destination: string): Observable<IMessage> {
    if (!this.isBrowser) {
      return EMPTY;
    }

    this.connect();
    return this.rxStomp.watch(destination);
  }

  publish(destination: string, body: string): void {
    if (!this.isBrowser) {
      return;
    }

    this.connect();
    this.rxStomp.publish({ destination, body });
  }

  disconnect(): void {
    if (!this.isBrowser) {
      return;
    }

    this.rxStomp.deactivate();
    this.isActivated = false;
    // Resetear backoff para que la proxima sesion empiece desde el delay base.
    this.reconnectAttempts = 0;
  }
}
