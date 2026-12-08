import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { userStatus } from '../common/enums/user_status.js';
import { PrismaService } from '../prisma/prisma.service.js';

type AccessPayload = { id: number; role: string; sid: number };

@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class NotificationsGateway implements OnGatewayConnection {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = this.readToken(client);
      if (!token) {
        client.disconnect();
        return;
      }

      const payload = await this.jwt.verifyAsync<AccessPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
      });
      if (typeof payload?.id !== 'number' || typeof payload.sid !== 'number') {
        client.disconnect();
        return;
      }

      await this.assertActiveSession(payload);
      client.data.user = payload;
      await client.join(this.room(payload.id));
    } catch {
      client.disconnect();
    }
  }

  emitToUser(userId: number, notification: object) {
    this.server.to(this.room(userId)).emit('notification', notification);
  }

  emitToUsers(userIds: number[], notification: object) {
    for (const userId of new Set(userIds)) {
      this.emitToUser(userId, notification);
    }
  }

  private room(userId: number) {
    return `user:${userId}`;
  }

  private readToken(client: Socket) {
    const header = client.handshake.headers?.token;
    const raw =
      (Array.isArray(header) ? header[0] : header) || client.handshake.auth?.token;
    if (typeof raw !== 'string') return undefined;
    const token = raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw.trim();
    return token || undefined;
  }

  private async assertActiveSession(payload: AccessPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.id },
      select: { status: true },
    });
    if (!user || user.status === userStatus.BANNED) {
      throw new Error('invalid user');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      select: { userId: true, revokedAt: true, expiresAt: true },
    });
    if (
      !session ||
      session.userId !== payload.id ||
      session.revokedAt ||
      session.expiresAt <= new Date()
    ) {
      throw new Error('invalid session');
    }
  }
}
