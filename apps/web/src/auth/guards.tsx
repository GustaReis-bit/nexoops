import type { UserRole } from '@nexoops/shared';
import { Navigate, Outlet, useLocation } from 'react-router';
import { Button } from '../components/form.js';
import { useCurrentUser, useSession } from './session.js';

/** Só decide o que mostrar. Quem protege os dados é a API. */
export function RequireSession() {
  const { state, retry } = useSession();
  const { pathname } = useLocation();

  if (state.status === 'loading') return <FullPageMessage text="Carregando…" />;
  if (state.status === 'unavailable') {
    return (
      <FullPageMessage text="Não foi possível falar com a API.">
        <Button onClick={retry}>Tentar de novo</Button>
      </FullPageMessage>
    );
  }
  if (state.status === 'anonymous') {
    return <Navigate to="/entrar" replace state={{ from: pathname }} />;
  }
  return <Outlet />;
}

export function RequireRole({ roles }: { roles: UserRole[] }) {
  if (roles.includes(useCurrentUser().role)) return <Outlet />;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Acesso restrito</h1>
      <p className="mt-2 text-sm text-muted">Seu papel não permite abrir esta tela.</p>
    </>
  );
}

function FullPageMessage({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-4 px-4">
      <p role="status" className="text-sm text-muted">
        {text}
      </p>
      {children}
    </main>
  );
}
