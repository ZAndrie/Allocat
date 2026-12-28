import type { Transaction } from '../core';
import { apiRequest } from './client';

export interface PaginatedTransactionsResponse {
  data: Transaction[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    has_more: boolean;
  };
}

export async function apiListTransactions(
  token: string,
  params: {
    page?: number;
    perPage?: number;
    type?: 'ALL' | 'PERSONAL' | 'SHARED' | 'INCOME' | 'TRANSFERS';
    bucketId?: string;
    categoryId?: string;
    search?: string;
  } = {}
): Promise<PaginatedTransactionsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.perPage) qs.set('per_page', String(params.perPage));
  if (params.type && params.type !== 'ALL') qs.set('type', params.type);
  if (params.bucketId) qs.set('bucket_id', params.bucketId);
  if (params.categoryId) qs.set('category_id', params.categoryId);
  if (params.search?.trim()) qs.set('search', params.search.trim());

  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiRequest<PaginatedTransactionsResponse>(`/transactions${suffix}`, {
    method: 'GET',
    token,
  });
}
