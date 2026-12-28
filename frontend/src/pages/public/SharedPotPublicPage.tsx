import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, ReceiptText, Users } from 'lucide-react';
import { apiGetPublicSharedPot, type PublicSharedPotPayload } from '../../api';
import { formatMoney, toLocalDateKey } from '../../core';
import { AllocatLogo } from '../../components';

export function SharedPotPublicPage() {
  const { shareToken = '' } = useParams<{ shareToken: string }>();
  const [data, setData] = useState<PublicSharedPotPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    apiGetPublicSharedPot(shareToken)
      .then((payload) => {
        if (!active) return;
        setData(payload);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'This shared group pot link could not be loaded.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [shareToken]);

  const fmt = (cents: number) => formatMoney(cents, data?.currency_code ?? 'PHP');

  return (
    <div className="min-h-dvh bg-white text-[#18181B] flex flex-col">
      <header className="border-b border-[#E4E4E7] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[68px] max-w-4xl items-center justify-between px-5 sm:px-8">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <AllocatLogo size="sm" />
            <span className="text-xl font-normal tracking-tight text-[#18181B]">Allocat</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-[#52525B] hover:text-[#18181B] transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Homepage
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-4xl px-5 sm:px-8 py-10 sm:py-14">
        {loading && (
          <div className="py-20 text-center text-base text-[#71717A]">
            Loading shared group pot...
          </div>
        )}

        {!loading && error && (
          <div className="mx-auto max-w-md rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-8 text-center space-y-4">
            <h1 className="text-3xl font-normal text-[#18181B]">Link unavailable</h1>
            <p className="text-base text-[#52525B] leading-relaxed">{error}</p>
            <Link
              to="/"
              className="inline-flex items-center rounded-full bg-[#18181B] px-6 py-2.5 text-sm text-white hover:bg-[#27272A] transition"
            >
              Go to Allocat
            </Link>
          </div>
        )}

        {!loading && data && (
          <div className="space-y-10">
            {/* Title Band */}
            <div className="space-y-2 border-b border-[#E4E4E7] pb-6">
              <div className="inline-flex items-center gap-1.5 text-sm italic text-[#059669]">
                <Users className="h-4 w-4" />
                Read-only shared group pot
              </div>
              <h1 className="text-4xl sm:text-5xl font-normal tracking-[-0.025em] text-[#18181B]">
                {data.pot.name}
              </h1>
              <p className="text-base text-[#52525B]">
                Custodian: <span className="text-[#18181B]">{data.custodian_name}</span>
                {data.pot.updated_at && (
                  <span> · Updated {toLocalDateKey(data.pot.updated_at)}</span>
                )}
              </p>
            </div>

            {/* Totals Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-[#F4F4F5] p-5 border-t-2 border-[#10B981]">
                <div className="text-sm text-[#52525B]">Total collected</div>
                <div className="mt-1 text-3xl font-normal text-[#059669] tabular-nums">
                  {fmt(data.totals.collected_cents)}
                </div>
              </div>
              <div className="rounded-xl bg-[#F4F4F5] p-5 border-t-2 border-[#18181B]">
                <div className="text-sm text-[#52525B]">Total group expenses</div>
                <div className="mt-1 text-3xl font-normal text-[#18181B] tabular-nums">
                  {fmt(data.totals.spent_cents)}
                </div>
              </div>
              <div className="rounded-xl bg-[#18181B] p-5 text-white">
                <div className="text-sm text-[#A1A1AA]">Remaining pot balance</div>
                <div className="mt-1 text-3xl font-normal text-[#34D399] tabular-nums">
                  {fmt(data.totals.balance_cents)}
                </div>
              </div>
            </div>

            {/* Member Contributions */}
            {data.contributors.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-2xl font-normal text-[#18181B]">Member contributions</h2>
                <div className="overflow-x-auto border-y border-[#E4E4E7]">
                  <table className="w-full text-left text-[15px]">
                    <thead className="border-b border-[#E4E4E7] text-xs uppercase tracking-wider text-[#71717A]">
                      <tr>
                        <th className="py-3 pr-4 font-normal">Member</th>
                        <th className="py-3 px-4 text-right font-normal">Expected</th>
                        <th className="py-3 px-4 text-right font-normal">Paid</th>
                        <th className="py-3 pl-4 text-right font-normal">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4E7]">
                      {data.contributors.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3.5 pr-4 text-[#18181B]">{c.member_name}</td>
                          <td className="py-3.5 px-4 text-right text-[#52525B] tabular-nums">
                            {fmt(c.expected_cents)}
                          </td>
                          <td className="py-3.5 px-4 text-right text-[#18181B] tabular-nums">
                            {fmt(c.paid_cents)}
                          </td>
                          <td className="py-3.5 pl-4 text-right">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs ${
                                c.status === 'PAID'
                                  ? 'bg-[#10B981]/15 text-[#059669]'
                                  : c.status === 'PARTIAL'
                                    ? 'bg-[#F59E0B]/15 text-[#B45309]'
                                    : 'bg-[#F4F4F5] text-[#52525B]'
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Itemized Group Ledger + Receipts */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-5 w-5 text-[#059669]" />
                <h2 className="text-2xl font-normal text-[#18181B]">Itemized group ledger</h2>
              </div>

              {data.transactions.length === 0 ? (
                <p className="text-base text-[#71717A] py-6 border-y border-[#E4E4E7]">
                  No transactions recorded in this pot yet.
                </p>
              ) : (
                <ul className="divide-y divide-[#E4E4E7] border-y border-[#E4E4E7]">
                  {data.transactions.map((tx) => (
                    <li
                      key={tx.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                    >
                      <div className="space-y-0.5">
                        <div className="text-base text-[#18181B]">
                          {tx.note || tx.transaction_type}
                        </div>
                        <div className="text-sm text-[#71717A]">
                          {toLocalDateKey(tx.occurred_at)}
                          {tx.receipt_remote_url && (
                            <>
                              {' · '}
                              <a
                                href={tx.receipt_remote_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[#059669] underline underline-offset-4 hover:text-[#18181B]"
                              >
                                View receipt
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                      <div
                        className={`text-lg tabular-nums ${
                          tx.transaction_type === 'INCOME'
                            ? 'text-[#059669]'
                            : 'text-[#18181B]'
                        }`}
                      >
                        {tx.transaction_type === 'INCOME' ? '+' : '-'}
                        {fmt(tx.amount_cents)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
