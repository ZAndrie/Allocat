import { apiUploadReceipt, isApiConfigured } from '../api';
import { formatPHP, toLocalDateKey, type Bucket, type SharedPotContributor, type Transaction } from '../core';
import { db } from './database';
import { newId } from './repository';

/**
 * Compresses an uploaded image file client-side via Canvas (max 960px, JPEG 0.72)
 * so student phone storage isn't bloated by 5MB camera photos.
 */
export async function saveCompressedReceipt(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read receipt image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

  const id = newId();
  await db.receiptBlobs.put({
    id,
    data_url: dataUrl,
    mime_type: 'image/jpeg',
    created_at: new Date().toISOString(),
  });
  return id;
}

export async function getReceiptDataUrl(receiptId: string): Promise<string | null> {
  const rec = await db.receiptBlobs.get(receiptId);
  return rec?.data_url ?? null;
}

/**
 * Resolves a receipt preview source from local IndexedDB first, falling back
 * to the cloud-synced remote URL so receipts remain viewable across devices.
 */
export async function resolveReceiptUrl(tx: {
  receipt_local_id?: string | null;
  receipt_remote_url?: string | null;
}): Promise<string | null> {
  if (tx.receipt_local_id) {
    const localUrl = await getReceiptDataUrl(tx.receipt_local_id);
    if (localUrl) return localUrl;
  }
  return tx.receipt_remote_url ?? null;
}

/**
 * Best-effort cloud upload of an already-compressed local receipt image.
 * Returns the remote URL if the Laravel backend is reachable, or null when offline.
 */
export async function uploadReceiptIfOnline(localReceiptId: string): Promise<string | null> {
  if (!isApiConfigured()) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const session = await db.authSession.get('current');
  if (!session?.token) return null;

  const rec = await db.receiptBlobs.get(localReceiptId);
  if (!rec) return null;

  try {
    const res = await fetch(rec.data_url);
    const blob = await res.blob();
    const uploaded = await apiUploadReceipt(session.token, blob, `${localReceiptId}.jpg`);
    return uploaded.receipt_remote_url;
  } catch {
    return null;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildSharedPotCsv(input: {
  pot: Bucket;
  contributors: SharedPotContributor[];
  transactions: Transaction[];
}): string {
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on text cells
  const esc = (v: string) => {
    const safe =
      /^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines: string[] = [];

  lines.push(['SHARED GROUP POT REPORT', input.pot.name].map(esc).join(','));
  lines.push(['Generated', toLocalDateKey()].map(esc).join(','));
  lines.push(['Current Balance PHP', (input.pot.current_balance_cents / 100).toFixed(2)].map(esc).join(','));
  lines.push('');

  lines.push(['CONTRIBUTORS', 'Expected PHP', 'Paid PHP', 'Status'].map(esc).join(','));
  for (const c of input.contributors) {
    lines.push(
      [
        c.member_name,
        (c.expected_cents / 100).toFixed(2),
        (c.paid_cents / 100).toFixed(2),
        c.status,
      ]
        .map(esc)
        .join(',')
    );
  }

  lines.push('');
  lines.push(['TRANSACTIONS', 'Date', 'Type', 'Amount PHP', 'Note'].map(esc).join(','));
  for (const tx of input.transactions) {
    lines.push(
      [
        tx.id.slice(0, 8),
        toLocalDateKey(tx.occurred_at),
        tx.transaction_type,
        (tx.amount_cents / 100).toFixed(2),
        tx.note ?? '',
      ]
        .map(esc)
        .join(',')
    );
  }

  return lines.join('\n');
}

/**
 * Opens a clean, print-ready Shared Pot Ledger & Receipt Proof sheet
 * so the custodian can Save as PDF and share directly in Messenger group chats.
 */
export async function openPrintableSharedPotReport(input: {
  pot: Bucket;
  contributors: SharedPotContributor[];
  transactions: Transaction[];
  custodianName: string;
}): Promise<boolean> {
  const win = window.open('', '_blank', 'width=820,height=920');
  if (!win) return false;
  win.opener = null;

  const isSafeImageUrl = (raw: string) =>
    /^(https?:\/\/|data:image\/(jpeg|jpg|png|webp);base64,|blob:)/i.test(raw.trim());

  const totalCollected = input.transactions
    .filter((t) => t.transaction_type === 'INCOME')
    .reduce((s, t) => s + t.amount_cents, 0);
  const totalSpent = input.transactions
    .filter((t) => t.transaction_type === 'EXPENSE')
    .reduce((s, t) => s + t.amount_cents, 0);

  const receiptsHtml: string[] = [];
  for (const tx of input.transactions) {
    if (!tx.receipt_local_id && !tx.receipt_remote_url) continue;
    const url = await resolveReceiptUrl(tx);
    if (url && isSafeImageUrl(url)) {
      receiptsHtml.push(`
        <div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px;break-inside:avoid;">
          <div style="font-size:12px;font-weight:700;margin-bottom:6px;">
            ${escapeHtml(tx.note || 'Group Expense')} — ${formatPHP(tx.amount_cents)} (${toLocalDateKey(tx.occurred_at)})
          </div>
          <img src="${escapeHtml(url)}" loading="lazy" decoding="async" style="max-width:100%;max-height:300px;border-radius:8px;object-fit:contain;" />
        </div>
      `);
    }
  }

  const contribRows = input.contributors
    .map(
      (c) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;font-weight:600;">${escapeHtml(c.member_name)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatPHP(c.expected_cents)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatPHP(c.paid_cents)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;font-weight:700;color:${
          c.status === 'PAID' ? '#047857' : c.status === 'PARTIAL' ? '#b45309' : '#be123c'
        };">${c.status}</td>
      </tr>`
    )
    .join('');

  const txRows = input.transactions
    .map(
      (t) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${toLocalDateKey(t.occurred_at)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(t.note || t.transaction_type)}</td>
        <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;color:${
          t.transaction_type === 'INCOME' ? '#047857' : '#0f172a'
        };">${t.transaction_type === 'INCOME' ? '+' : '-'}${formatPHP(t.amount_cents)}</td>
      </tr>`
    )
    .join('');

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Allocat — ${escapeHtml(input.pot.name)} Ledger</title>
  <style>
    body { font-family: 'Geist Variable', 'Geist', system-ui, -apple-system, sans-serif; color: #0f172a; margin: 28px; line-height: 1.45; }
    .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 18px 0; }
    .card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; background: #f8fafc; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; color: #64748b; padding: 8px; border-bottom: 2px solid #cbd5e1; }
    @media print { .no-print { display: none; } body { margin: 12px; } }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #7c3aed;padding-bottom:12px;">
    <div>
      <div style="font-size:11px;font-weight:800;color:#7c3aed;letter-spacing:0.06em;text-transform:uppercase;">Allocat · Isolated Group Pot Ledger</div>
      <h1 style="margin:4px 0 2px;font-size:22px;">${escapeHtml(input.pot.name)}</h1>
      <div style="font-size:12px;color:#64748b;">Custodian: ${escapeHtml(input.custodianName)} · Generated ${toLocalDateKey()}</div>
    </div>
    <button class="no-print" onclick="window.print()" style="background:#7c3aed;color:#fff;border:none;border-radius:10px;padding:10px 16px;font-weight:700;cursor:pointer;">Save / Print PDF</button>
  </div>

  <div class="cards">
    <div class="card"><div style="font-size:11px;color:#64748b;">Total Collected</div><div style="font-size:18px;font-weight:800;color:#047857;">${formatPHP(totalCollected)}</div></div>
    <div class="card"><div style="font-size:11px;color:#64748b;">Total Group Expenses</div><div style="font-size:18px;font-weight:800;">${formatPHP(totalSpent)}</div></div>
    <div class="card"><div style="font-size:11px;color:#64748b;">Remaining Pot Balance</div><div style="font-size:18px;font-weight:800;color:#6d28d9;">${formatPHP(input.pot.current_balance_cents)}</div></div>
  </div>

  ${
    input.contributors.length > 0
      ? `<h2 style="font-size:15px;margin-top:22px;">Member Contributions</h2>
         <table><thead><tr><th>Member</th><th style="text-align:right;">Expected</th><th style="text-align:right;">Paid</th><th style="text-align:center;">Status</th></tr></thead><tbody>${contribRows}</tbody></table>`
      : ''
  }

  <h2 style="font-size:15px;margin-top:22px;">Itemized Group Ledger</h2>
  <table><thead><tr><th>Date</th><th>Description</th><th style="text-align:right;">Amount</th></tr></thead><tbody>${
    txRows || '<tr><td colspan="3" style="padding:12px;color:#64748b;">No entries yet.</td></tr>'
  }</tbody></table>

  ${
    receiptsHtml.length > 0
      ? `<h2 style="font-size:15px;margin-top:24px;">Attached Receipts (${receiptsHtml.length})</h2>
         <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-top:10px;">${receiptsHtml.join('')}</div>`
      : ''
  }
</body>
</html>`);
  win.document.close();
  return true;
}
