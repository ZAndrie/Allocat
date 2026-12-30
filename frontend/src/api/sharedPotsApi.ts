import { apiRequest } from './client';
import type { ContributorStatus, CurrencyCode, TransactionType } from '../core';

export interface ShareLinkResponse {
  bucket_id: string;
  share_token: string;
  share_path: string;
}

export interface PublicSharedPotPayload {
  pot: {
    id: string;
    name: string;
    current_balance_cents: number;
    target_amount_cents: number | null;
    target_date: string | null;
    updated_at: string | null;
  };
  custodian_name: string;
  currency_code: CurrencyCode;
  totals: {
    collected_cents: number;
    spent_cents: number;
    balance_cents: number;
  };
  contributors: Array<{
    id: string;
    member_name: string;
    expected_cents: number;
    paid_cents: number;
    status: ContributorStatus;
  }>;
  transactions: Array<{
    id: string;
    transaction_type: TransactionType;
    amount_cents: number;
    note: string | null;
    receipt_remote_url: string | null;
    occurred_at: string;
  }>;
}

export async function apiCreateShareLink(
  token: string,
  bucketId: string,
  regenerate = false
): Promise<ShareLinkResponse> {
  return apiRequest<ShareLinkResponse>(`/shared-pots/${encodeURIComponent(bucketId)}/share-link`, {
    method: 'POST',
    token,
    body: { regenerate },
  });
}

export async function apiRevokeShareLink(
  token: string,
  bucketId: string
): Promise<{ bucket_id: string; share_token: null; message: string }> {
  return apiRequest<{ bucket_id: string; share_token: null; message: string }>(
    `/shared-pots/${encodeURIComponent(bucketId)}/share-link`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export async function apiGetPublicSharedPot(
  shareToken: string
): Promise<PublicSharedPotPayload> {
  return apiRequest<PublicSharedPotPayload>(
    `/public/shared-pots/${encodeURIComponent(shareToken)}`,
    { method: 'GET' }
  );
}
