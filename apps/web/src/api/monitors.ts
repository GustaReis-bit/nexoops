import type {
  CreateMonitorRequest,
  MonitorResponse,
  MonitorState,
  PaginatedResponse,
  UpdateMonitorRequest,
} from '@nexoops/shared';
import { PAGE_SIZE, request } from './client.js';

export interface MonitorFilters {
  page: number;
  search: string;
  state: MonitorState | '';
  archived: boolean;
}

/** Prefixo das consultas de monitores no cache. */
export const MONITORS_KEY = ['monitors'];

export function listMonitors({ page, search, state, archived }: MonitorFilters) {
  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (search) query.set('search', search);
  if (state) query.set('state', state);
  if (archived) query.set('archived', 'true');
  return request<PaginatedResponse<MonitorResponse>>('GET', `/monitors?${query}`);
}

/** O id vem do endereço da página, por isso é codificado. */
const monitorPath = (id: string) => `/monitors/${encodeURIComponent(id)}`;

export const getMonitor = (id: string) => request<MonitorResponse>('GET', monitorPath(id));

export const createMonitor = (monitor: CreateMonitorRequest) =>
  request<MonitorResponse>('POST', '/monitors', monitor);

export const updateMonitor = (id: string, change: UpdateMonitorRequest) =>
  request<MonitorResponse>('PATCH', monitorPath(id), change);

export type MonitorAction = 'pause' | 'resume' | 'archive';

export const runMonitorAction = (id: string, action: MonitorAction) =>
  request<MonitorResponse>('POST', `${monitorPath(id)}/${action}`);
