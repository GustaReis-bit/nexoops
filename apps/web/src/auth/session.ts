import type { UserResponse } from '@nexoops/shared';
import { createContext, useContext } from 'react';

export type SessionState =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: UserResponse };

export interface SessionContextValue {
  state: SessionState;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  /** Tenta recuperar a sessão de novo, depois de uma falha de rede. */
  retry: () => void;
}

export interface RegisterData {
  setupToken: string;
  name: string;
  email: string;
  password: string;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession exige o SessionProvider');
  return value;
}

/** Para telas que só existem depois do login. */
export function useCurrentUser(): UserResponse {
  const { state } = useSession();
  if (state.status !== 'authenticated') throw new Error('Tela protegida sem usuário');
  return state.user;
}
