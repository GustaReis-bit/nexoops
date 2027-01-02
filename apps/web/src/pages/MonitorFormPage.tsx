import {
  type CreateMonitorRequest,
  MONITOR_LIMITS,
  type MonitorHeaderInput,
  type MonitorMethod,
  type MonitorResponse,
} from '@nexoops/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { describeError } from '../api/client.js';
import { createMonitor, getMonitor, MONITORS_KEY, updateMonitor } from '../api/monitors.js';
import {
  Button,
  ButtonLink,
  ErrorMessage,
  Field,
  readField,
  Select,
  TextArea,
} from '../components/form.js';

/** Atende /monitores/novo e /monitores/:id/editar. */
export function MonitorFormPage() {
  const { id } = useParams();
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">
        {id ? 'Editar monitor' : 'Novo monitor'}
      </h1>
      {id ? <EditMonitor key={id} id={id} /> : <MonitorForm />}
    </>
  );
}

function EditMonitor({ id }: { id: string }) {
  const monitor = useQuery({
    queryKey: [...MONITORS_KEY, 'detail', id],
    queryFn: () => getMonitor(id),
  });
  if (monitor.data?.archivedAt) {
    return <ErrorMessage>Um monitor arquivado não pode ser alterado.</ErrorMessage>;
  }
  if (monitor.data) return <MonitorForm monitor={monitor.data} />;
  if (monitor.isError) return <ErrorMessage>{describeError(monitor.error)}</ErrorMessage>;
  return (
    <p role="status" className="text-sm text-muted">
      Carregando monitor…
    </p>
  );
}

interface HeaderRow {
  key: number;
  name: string;
  value: string;
  /** Já está salvo: a API não devolve o valor, e enviar sem ele o mantém. */
  saved: boolean;
}

function readMonitor(form: FormData, headers: HeaderRow[]): CreateMonitorRequest {
  return {
    name: readField(form, 'name'),
    description: readField(form, 'description') || null,
    url: readField(form, 'url'),
    method: readField(form, 'method') as MonitorMethod,
    intervalSeconds: Number(readField(form, 'intervalSeconds')),
    timeoutMs: Number(readField(form, 'timeoutMs')),
    expectedStatuses: readField(form, 'expectedStatuses')
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map(Number),
    // Desabilitado quando o método é HEAD, e por isso ausente do formulário.
    expectedText: readField(form, 'expectedText') || null,
    headers: headers.map(({ name, value, saved }): MonitorHeaderInput =>
      saved && !value ? { name } : { name: name.trim(), value },
    ),
    isActive: form.get('startPaused') === null,
  };
}

function MonitorForm({ monitor }: { monitor?: MonitorResponse }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [method, setMethod] = useState<MonitorMethod>(monitor?.method ?? 'GET');
  const [headers, setHeaders] = useState<HeaderRow[]>(() =>
    (monitor?.headerNames ?? []).map((name, key) => ({ key, name, value: '', saved: true })),
  );
  const submit = useMutation({
    mutationFn: (form: FormData) => {
      const { isActive, ...settings } = readMonitor(form, headers);
      return monitor
        ? updateMonitor(monitor.id, settings)
        : createMonitor({ ...settings, isActive });
    },
    onSuccess: async ({ id }) => {
      await queryClient.invalidateQueries({ queryKey: MONITORS_KEY });
      await navigate(`/monitores/${id}`);
    },
  });
  const { intervalSeconds, timeoutMs } = MONITOR_LIMITS;

  return (
    <form
      aria-label={monitor ? 'Editar monitor' : 'Novo monitor'}
      className="grid gap-5 rounded-lg border border-line bg-surface p-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate(new FormData(event.currentTarget));
      }}
    >
      <div className="sm:col-span-2">
        <Field
          label="Nome"
          name="name"
          autoComplete="off"
          maxLength={MONITOR_LIMITS.nameLength}
          defaultValue={monitor?.name}
        />
      </div>
      <div className="sm:col-span-2">
        <TextArea
          label="Descrição (opcional)"
          name="description"
          maxLength={MONITOR_LIMITS.descriptionLength}
          defaultValue={monitor?.description ?? ''}
        />
      </div>
      <div className="sm:col-span-2">
        <Field
          label="URL"
          name="url"
          type="url"
          autoComplete="off"
          placeholder="https://api.example.com/health"
          maxLength={MONITOR_LIMITS.urlLength}
          defaultValue={monitor?.url}
          hint="Endereço público. Todos os usuários veem a URL: não inclua chaves nem tokens."
        />
      </div>
      <label className="block text-sm font-medium">
        <span className="mb-1.5 block">Método</span>
        <Select
          name="method"
          value={method}
          onChange={(event) => setMethod(event.target.value as MonitorMethod)}
        >
          <option>GET</option>
          <option>HEAD</option>
        </Select>
      </label>
      <Field
        label="Status esperados"
        name="expectedStatuses"
        autoComplete="off"
        defaultValue={monitor?.expectedStatuses.join(', ') ?? '200'}
        hint="De 200 a 599, separados por vírgula."
      />
      <Field
        label="Intervalo (segundos)"
        name="intervalSeconds"
        type="number"
        min={intervalSeconds.min}
        max={intervalSeconds.max}
        defaultValue={monitor?.intervalSeconds ?? intervalSeconds.default}
        hint={`De ${intervalSeconds.min} a ${intervalSeconds.max}.`}
      />
      <Field
        label="Timeout (milissegundos)"
        name="timeoutMs"
        type="number"
        min={timeoutMs.min}
        max={timeoutMs.max}
        defaultValue={monitor?.timeoutMs ?? timeoutMs.default}
        hint={`De ${timeoutMs.min} a ${timeoutMs.max}.`}
      />
      <div className="sm:col-span-2">
        <Field
          label="Texto esperado (opcional)"
          name="expectedText"
          autoComplete="off"
          required={false}
          disabled={method === 'HEAD'}
          maxLength={MONITOR_LIMITS.expectedTextLength}
          defaultValue={monitor?.expectedText ?? ''}
          hint={
            method === 'HEAD'
              ? 'Indisponível com HEAD, cuja resposta não tem corpo.'
              : 'Trecho que o corpo da resposta precisa conter.'
          }
        />
      </div>
      <HeadersEditor headers={headers} onChange={setHeaders} />
      {!monitor && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="startPaused" className="size-4 accent-accent" />
          Criar pausado
        </label>
      )}
      {submit.isError && (
        <div className="sm:col-span-2">
          <ErrorMessage>{describeError(submit.error)}</ErrorMessage>
        </div>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" variant="primary" disabled={submit.isPending}>
          {submit.isPending ? 'Salvando…' : monitor ? 'Salvar' : 'Cadastrar'}
        </Button>
        <ButtonLink to={monitor ? `/monitores/${monitor.id}` : '/monitores'}>Cancelar</ButtonLink>
      </div>
    </form>
  );
}

function HeadersEditor(props: { headers: HeaderRow[]; onChange: (headers: HeaderRow[]) => void }) {
  const { headers, onChange } = props;
  const edit = (key: number, change: Partial<HeaderRow>) =>
    onChange(headers.map((header) => (header.key === key ? { ...header, ...change } : header)));

  return (
    <fieldset className="grid gap-3 sm:col-span-2">
      <legend className="mb-1.5 text-sm font-medium">Headers (opcional)</legend>
      <p className="text-xs text-muted">
        Headers de autenticação não são aceitos: o NexoOps não guarda credenciais.
      </p>
      {headers.map(({ key, name, value, saved }, index) => (
        <div key={key} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Field
            label={`Nome do header ${index + 1}`}
            autoComplete="off"
            maxLength={MONITOR_LIMITS.headerNameLength}
            value={name}
            // O valor salvo pertence a este nome. Para renomear, remova e adicione outro.
            readOnly={saved}
            onChange={(event) => edit(key, { name: event.target.value })}
          />
          <Field
            label={`Valor do header ${index + 1}`}
            autoComplete="off"
            maxLength={MONITOR_LIMITS.headerValueLength}
            value={value}
            required={!saved}
            placeholder={saved ? 'Valor salvo. Preencha para trocar.' : undefined}
            onChange={(event) => edit(key, { value: event.target.value })}
          />
          <Button
            aria-label={`Remover header ${index + 1}`}
            onClick={() => onChange(headers.filter((header) => header.key !== key))}
          >
            Remover
          </Button>
        </div>
      ))}
      {headers.length < MONITOR_LIMITS.headers && (
        <div>
          <Button
            onClick={() =>
              onChange([
                ...headers,
                {
                  key: Math.max(-1, ...headers.map(({ key }) => key)) + 1,
                  name: '',
                  value: '',
                  saved: false,
                },
              ])
            }
          >
            Adicionar header
          </Button>
        </div>
      )}
    </fieldset>
  );
}
