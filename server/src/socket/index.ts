import type http from 'node:http';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../../../shared/types.js';
import { prisma } from '../prisma/client.js';
import type { AuthenticatedUser } from '../types/express.js';
import { verifyToken } from '../utils/jwt.js';

interface SocketData {
  user: AuthenticatedUser;
}

export type WorkSphereIO = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

let ioInstance: WorkSphereIO | null = null;

export function projectRoom(projectId: string): string {
  return `project:${projectId}`;
}

export function initSocket(httpServer: http.Server): WorkSphereIO {
  const io: WorkSphereIO = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    },
  });

  io.use((socket, next) => {
    const authToken = socket.handshake.auth?.token;
    const headerAuth = socket.handshake.headers.authorization;
    const rawToken =
      typeof authToken === 'string' && authToken.trim()
        ? authToken.trim()
        : typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')
          ? headerAuth.slice(7).trim()
          : '';

    if (!rawToken) {
      next(new Error('Authentication token required'));
      return;
    }

    try {
      socket.data.user = verifyToken(rawToken);
      next();
    } catch {
      next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('project:join', async (projectId, ack) => {
      if (typeof projectId !== 'string' || !projectId) {
        ack?.({ ok: false, error: 'Invalid project ID' });
        return;
      }

      try {
        const project = await prisma.project.findUnique({
          where: { id: projectId },
          select: { organizationId: true },
        });

        if (!project) {
          ack?.({ ok: false, error: 'Project not found' });
          return;
        }

        const membership = await prisma.teamMember.findUnique({
          where: {
            userId_organizationId: {
              userId: socket.data.user.id,
              organizationId: project.organizationId,
            },
          },
        });

        if (!membership) {
          ack?.({ ok: false, error: 'Access denied to this project' });
          return;
        }

        await socket.join(projectRoom(projectId));
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: 'Failed to join project room' });
      }
    });

    socket.on('project:leave', (projectId) => {
      if (typeof projectId === 'string' && projectId) {
        void socket.leave(projectRoom(projectId));
      }
    });
  });

  ioInstance = io;
  return io;
}

export function getIO(): WorkSphereIO | null {
  return ioInstance;
}
