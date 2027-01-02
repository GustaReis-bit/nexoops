import type { PaginatedResponse, UserResponse, UserRole, UserStatus } from '@nexoops/shared';
import { PAGE_SIZE, request } from './client.js';

export interface NewUser {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export const listUsers = (page: number) =>
  request<PaginatedResponse<UserResponse>>('GET', `/users?page=${page}&pageSize=${PAGE_SIZE}`);

export const createUser = (user: NewUser) => request<UserResponse>('POST', '/users', user);

export const updateUser = (id: string, change: { role?: UserRole; status?: UserStatus }) =>
  request<UserResponse>('PATCH', `/users/${id}`, change);

export const changePassword = (currentPassword: string, newPassword: string) =>
  request<void>('PUT', '/users/me/password', { currentPassword, newPassword });
