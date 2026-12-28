import { ApiHttpError, ApiNetworkError, isApiConfigured } from './client';

export interface UploadedReceiptResponse {
  id: string;
  path: string;
  receipt_remote_url: string;
}

const configuredBase = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');

export async function apiUploadReceipt(
  token: string,
  blob: Blob,
  filename = 'receipt.jpg'
): Promise<UploadedReceiptResponse> {
  if (!isApiConfigured()) {
    throw new ApiNetworkError('API URL is not configured.');
  }

  const form = new FormData();
  form.append('receipt', blob, filename);

  const url = configuredBase ? `${configuredBase}/api/v1/receipts` : '/api/v1/receipts';

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: form,
    });
  } catch {
    throw new ApiNetworkError();
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new ApiNetworkError('Unexpected non-JSON response from API.');
  }

  const payload = (await response.json()) as {
    message?: string;
    errors?: Record<string, string[]>;
  } & Partial<UploadedReceiptResponse>;

  if (!response.ok) {
    throw new ApiHttpError(
      response.status,
      payload.message ?? 'Could not upload receipt image.',
      payload.errors ?? {}
    );
  }

  return payload as UploadedReceiptResponse;
}
