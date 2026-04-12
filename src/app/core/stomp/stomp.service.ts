import { Injectable, inject } from '@angular/core';
import { RxStomp } from '@stomp/rx-stomp';
import type { IMessage, RxStompConfig } from '@stomp/rx-stomp';
import SockJS from 'sockjs-client';
import type { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';

@Injectable({ providedIn: 'root' })
export class StompService {
  private readonly auth = inject(AuthService);
  private readonly rxStomp = new RxStomp();

  connect(): void {
    if (this.rxStomp.connected()) {
      return;
    }

    const token = this.auth.getToken();
    if (!token) {
      throw new Error('No hay JWT para inicializar STOMP.');
    }

    const config: RxStompConfig = {
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      heartbeatIncoming: 0,
      heartbeatOutgoing: 20000,
      reconnectDelay: 5000,
    };

    this.rxStomp.configure(config);
    this.rxStomp.activate();
  }

  watch(destination: string): Observable<IMessage> {
    this.connect();
    return this.rxStomp.watch(destination);
  }

  publish(destination: string, body: string): void {
    this.connect();
    this.rxStomp.publish({ destination, body });
  }

  disconnect(): void {
    this.rxStomp.deactivate();
  }
}
