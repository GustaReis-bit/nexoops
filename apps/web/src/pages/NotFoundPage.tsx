import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="mt-2 text-sm text-muted">
        O endereço não existe.{' '}
        <Link to="/" className="text-accent underline">
          Voltar ao início
        </Link>
      </p>
    </>
  );
}
