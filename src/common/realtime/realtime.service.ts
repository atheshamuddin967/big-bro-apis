import { Injectable, Logger } from '@nestjs/common';
import { Server } from 'socket.io';

@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);
  private server: Server | null = null;
  private readonly queued: Array<
    [room: string, event: string, payload: unknown]
  > = [];

  bind(server: Server): void {
    this.server = server;
    // With @WebSocketGateway({ namespace: '/realtime' }), Nest injects the
    // Namespace as `server`. The adapter lives at `server.adapter`, not at
    // `server.sockets.adapter` (Namespace.sockets is a Map<id, Socket>).
    const ns = server as unknown as {
      adapter?: { rooms?: Map<string, Set<string>> };
      name?: string;
    };
    this.logger.log(
      `Realtime server bound ${JSON.stringify({
        queued: this.queued.length,
        hasAdapter: !!ns.adapter,
        nsp: ns.name ?? null,
      })}`,
    );
    while (this.queued.length > 0) {
      const [room, event, payload] = this.queued.shift()!;
      this.emit(room, event, payload);
    }
  }

  emit(room: string, event: string, payload: unknown): void {
    if (!this.server) {
      this.logger.warn(
        `Realtime emit queued before bind ${JSON.stringify({ room, event })}`,
      );
      this.queued.push([room, event, payload]);
      return;
    }

    const ns = this.server as unknown as {
      adapter?: { rooms?: Map<string, Set<string>> };
    };
    const rooms = ns.adapter?.rooms;
    const socketIds = rooms?.get(room);
    const socketCount = socketIds?.size ?? 0;

    if (!rooms) {
      this.logger.error(
        `Realtime emit adapter missing ${JSON.stringify({
          room,
          event,
          hasAdapter: !!ns.adapter,
        })}`,
      );
      try {
        this.server.to(room).emit(event, payload);
      } catch (err) {
        this.logger.error(
          `Realtime emit fallback failed ${JSON.stringify({
            room,
            event,
            error: (err as Error)?.message,
          })}`,
        );
      }
      return;
    }

    if (socketCount === 0) {
      const knownRooms = Array.from(rooms.keys());
      this.logger.warn(
        `Realtime emit to empty room ${JSON.stringify({
          room,
          event,
          knownRoomCount: knownRooms.length,
          sampleRooms: knownRooms.slice(0, 20),
        })}`,
      );
    } else {
      this.logger.log(
        `Realtime emit ${JSON.stringify({
          room,
          event,
          socketCount,
          socketIds: Array.from(socketIds ?? []),
        })}`,
      );
    }

    this.server.to(room).emit(event, payload);
  }
}
