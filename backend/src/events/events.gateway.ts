import { Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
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

  constructor(private readonly moduleRef: ModuleRef) {}

  async handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);

    const { MonitorsService } = await import('../monitors/monitors.service.js');
    const monitorsService = this.moduleRef.get(MonitorsService, { strict: false });
    const monitors = await monitorsService.findAllEnriched();
    client.emit('monitorList', monitors);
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
