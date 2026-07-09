import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import session from 'express-session';
import passport from 'passport';
import { IncomingMessage } from 'http';

interface AuthenticatedRequest extends IncomingMessage {
  session: any;
  user: any;
}

class WebsocketManager {
  private wss: WebSocketServer | null = null;
  private userClients: Map<string, Set<WebSocket>> = new Map();

  init(server: Server, sessionMiddleware: any) {
    this.wss = new WebSocketServer({ noServer: true });

    server.on('upgrade', (request, socket, head) => {
      sessionMiddleware(request as any, {} as any, () => {
        const req = request as any;
        if (!req.session || !req.session.passport || !req.session.passport.user) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        this.wss?.handleUpgrade(request, socket, head, (ws) => {
          this.wss?.emit('connection', ws, request);
        });
      });
    });

    this.wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
      const req = request as any;
      const userId = req.session.passport.user;

      if (!this.userClients.has(userId)) {
        this.userClients.set(userId, new Set());
      }
      this.userClients.get(userId)?.add(ws);

      ws.on('close', () => {
        this.userClients.get(userId)?.delete(ws);
        if (this.userClients.get(userId)?.size === 0) {
          this.userClients.delete(userId);
        }
      });
    });
  }

  sendToUser(userId: string, data: any) {
    const clients = this.userClients.get(userId);
    if (clients) {
      const message = JSON.stringify(data);
      clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      });
    }
  }

  broadcast(data: any) {
    const message = JSON.stringify(data);
    this.wss?.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }
}

export const websocketManager = new WebsocketManager();
