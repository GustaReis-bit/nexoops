import type { AuthResponse } from '@nexoops/shared';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  handleSessionLost,
  refreshSession,
  request,
  requestPublic,
  setAccessToken,
} from '../api/client.js';
import { SessionContext, type SessionContextValue, type SessionState } from './session.js';

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  /** Descarta também os dados em cache, para não sobrar nada de um usuário para o próximo. */
  const endSession = useCallback(() => {
    setAccessToken(null);
    queryClient.clear();
    setState({ status: 'anonymous' });
  }, [queryClient]);

  const restore = useCallback(
    () =>
      refreshSession().then(
        (session) =>
          setState(
            session ? { status: 'authenticated', user: session.user } : { status: 'anonymous' },
          ),
        // Falha de rede ou da API não significa sessão encerrada.
        () => setState({ status: 'unavailable' }),
      ),
    [],
  );

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => handleSessionLost(endSession), [endSession]);

  const value = useMemo<SessionContextValue>(() => {
    const start = ({ accessToken, user }: AuthResponse) => {
      setAccessToken(accessToken);
      setState({ status: 'authenticated', user });
    };
    return {
      state,
      login: async (email, password) =>
        start(await requestPublic('POST', '/auth/login', { email, password })),
      register: async (data) => start(await requestPublic('POST', '/auth/register', data)),
      logout: async () => {
        await request('POST', '/auth/logout');
        endSession();
      },
      retry: () => {
        setState({ status: 'loading' });
        void restore();
      },
    };
  }, [state, endSession, restore]);

  return <SessionContext value={value}>{children}</SessionContext>;
}
