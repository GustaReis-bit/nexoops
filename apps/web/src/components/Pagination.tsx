import { PAGE_SIZE } from '../api/client.js';
import { Button } from './form.js';

export function Pagination(props: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const { page, total, onChange } = props;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages === 1) return null;
  return (
    <nav aria-label="Páginas" className="mt-4 flex items-center justify-end gap-3 text-sm">
      <Button disabled={page === 1} onClick={() => onChange(page - 1)}>
        Anterior
      </Button>
      <span className="text-muted">
        Página {page} de {pages}
      </span>
      <Button disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Próxima
      </Button>
    </nav>
  );
}
