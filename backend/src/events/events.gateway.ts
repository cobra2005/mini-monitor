import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    credentials: true,
  },
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(EventsGateway.name);

  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);

    client.emit('monitorList', []);
    client.emit('heartbeat', {
      monitorID: 0,
      status: 1,
      time: new Date().toISOString(),
      msg: 'WebSocket scaffold ready',
      ping: 0,
      retries: 0,
      uptime_percent: 100,
    });
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  emitMonitorList(monitors: unknown[]) {
    this.server.emit('monitorList', monitors);
  }

  emitHeartbeat(payload: unknown) {
    this.server.emit('heartbeat', payload);
  }
}
