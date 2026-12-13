import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@shared/types';
import { TOKEN_STORAGE_KEY } from './api';

export type WorkSphereSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? import.meta.env.VITE_API_URL ?? '';

export function createProjectSocket(): WorkSphereSocket {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY) ?? '';
  return io(SOCKET_URL || undefined, {
    auth: { token },
    autoConnect: true,
    transports: ['websocket', 'polling'],
  });
}
