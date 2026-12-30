import { io, type Socket } from 'socket.io-client';
import { useAuthStore } from '../stores/auth.store';

declare const process: { env?: Record<string, string | undefined> } | undefined;

const API_BASE_URL = process?.env?.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000';

let socketInstance: Socket | null = null;

export function getSocket(): Socket | null {
  const token = useAuthStore.getState().accessToken;
  if (!token) return null;

  if (!socketInstance) {
    socketInstance = io(API_BASE_URL, {
      auth: { token },
      transports: ['websocket'],
      autoConnect: true,
    });
  } else if (!socketInstance.connected) {
    socketInstance.auth = { token };
    socketInstance.connect();
  }

  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
