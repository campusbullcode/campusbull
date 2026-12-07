import React, { useState, useEffect, useMemo } from 'react';
import { apiFetch } from '../../utils/api';

const STATUS_STYLE = {
  PENDING: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  VERIFIED: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  REJECTED: 'bg-red-500/10 text-red-600 dark:text-red-400',
};

const inr = (n) => (Number.isFinite(n) ? `₹${n.toLocaleString('en-IN')}` : '—');
const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function AdminPayments() {
  const [data, setData] = useState({ summary: null, payments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [verifying, setVerifying] = useState(null); // payment being checked in the verify dialog
  const [days, setDays] = useState('365');
  const [copied, setCopied] = useState(false);

  const openVerify = (p) => { setDays('365'); setCopied(false); setError(''); setVerifying(p); };
  const copyUtr = async (utr) => {
    try { await navigator.clipboard.writeText(utr); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked: the UTR is selectable on screen */ }
  };

  const load = async () => {
    try {
      setData(await apiFetch('/admin/payments'));
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load payments');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const review = async (p, status) => {
    let adminNote;
    let proDays;
    if (status === 'REJECTED') {
      adminNote = window.prompt('Reason for rejecting (optional, only visible to admins):', p.adminNote || '');
      if (adminNote === null) return; // cancelled
    }
    if (status === 'VERIFIED' && p.grantsPro) {
      proDays = Number(days);
      if (!Number.isInteger(proDays) || proDays < 1 || proDays > 3650) { setError('Enter the PRO duration as a whole number of days, e.g. 365'); return; }
    }
    if (status !== 'VERIFIED' && p.status === 'VERIFIED' && p.proDays
      && !window.confirm(`This will take back the ${p.proDays} days of PRO that this payment gave ${p.name}. Continue?`)) return;
    setBusyId(p.id);
    try {
      await apiFetch(`/admin/payments/${p.id}`, { method: 'PATCH', body: JSON.stringify({ status, ...(adminNote !== undefined ? { adminNote } : {}), ...(proDays ? { proDays } : {}) }) });
      setVerifying(null);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to update payment');
    } finally {
      setBusyId(null);
    }
  };

  const q = search.trim().toLowerCase();
  const rows = useMemo(() => data.payments.filter(p => {
    if (filter !== 'All' && p.status !== filter) return false;
    return !q || [p.name, p.email, p.phone, p.utr, p.service].some(v => v?.toLowerCase().includes(q));
  }), [data.payments, filter, q]);

  const s = data.summary;
  const stats = [
    { label: 'Verified revenue', value: s ? inr(s.verifiedAmount) : '—', sub: s ? `${s.verified} verified` : '' },
    { label: 'Pending', value: s ? s.pending : '—', sub: s ? `${inr(s.pendingAmount)} awaiting check` : '' },
    { label: 'Rejected', value: s ? s.rejected : '—', sub: '' },
    { label: 'All submissions', value: s ? s.total : '—', sub: '' },
  ];

  const Actions = ({ p }) => (
    <div className="flex items-center gap-1 justify-end flex-wrap">
      {p.status !== 'VERIFIED' && (
        <button disabled={busyId === p.id} onClick={() => openVerify(p)} className="px-2.5 py-1.5 rounded-lg border-0 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold hover:bg-emerald-500/20 disabled:opacity-40">Verify</button>
      )}
      {p.status !== 'REJECTED' && (
        <button disabled={busyId === p.id} onClick={() => review(p, 'REJECTED')} className="px-2.5 py-1.5 rounded-lg border-0 bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-bold hover:bg-red-500/20 disabled:opacity-40">Reject</button>
      )}
      {p.status !== 'PENDING' && (
        <button disabled={busyId === p.id} onClick={() => review(p, 'PENDING')} className="px-2.5 py-1.5 rounded-lg border-0 bg-transparent text-on-surface/60 text-xs font-bold hover:text-on-surface disabled:opacity-40" title="Move back to pending">Undo</button>
      )}
    </div>
  );

  return (
    <>
      <header className="sticky top-0 w-full h-16 bg-[var(--surface)]/80 backdrop-blur-md z-40 flex items-center gap-3 px-4 md:px-8 font-['Space_Grotesk'] border-b border-on-surface/5">
        <div className="relative flex-1 max-w-sm">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface/50 text-sm">search</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-surface-container-low border-none rounded-full py-2 pl-9 pr-4 text-sm text-on-surface placeholder-on-surface/40 focus:ring-1 focus:ring-primary/40 outline-none"
            placeholder="Search name, email, UTR…"
          />
        </div>
        <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-lg">
          {['All', 'PENDING', 'VERIFIED', 'REJECTED'].map(opt => (
            <button
              key={opt}
              onClick={() => setFilter(opt)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${filter === opt ? 'bg-primary/15 text-primary' : 'text-on-surface/60 hover:text-on-surface'}`}
            >
              {opt === 'All' ? 'All' : opt[0] + opt.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </header>

      <section className="flex-1 px-4 md:px-8 py-6 overflow-y-auto h-[calc(100vh-64px)]">
        <div className="mb-6">
          <h2 className="text-2xl md:text-4xl font-bold text-on-surface tracking-tight font-['Space_Grotesk']">Payments</h2>
          <p className="text-on-surface/50 text-sm mt-1">
            Payments students report after paying by UPI. There is no payment gateway, so check each UTR against your bank / UPI statement before marking it verified. Verifying a Premium Plan payment switches the student to PRO for the number of days you enter, and back to Free automatically when it ends.
          </p>
        </div>

        {error && <p className="text-red-600 dark:text-red-400 text-sm mb-4">{error}</p>}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {stats.map(st => (
            <div key={st.label} className="bg-surface-container-low p-4 rounded-2xl">
              <p className="text-on-surface/50 text-[10px] font-bold uppercase tracking-widest mb-1">{st.label}</p>
              <h3 className="text-2xl font-bold text-on-surface">{st.value}</h3>
              {st.sub && <p className="text-xs text-on-surface/50 mt-0.5">{st.sub}</p>}
            </div>
          ))}
        </div>

        {/* Desktop table */}
        <div className="hidden md:block bg-surface-container-low rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-highest/30">
                  {['Student', 'Service', 'Amount', 'UTR', 'Submitted', 'Status', ''].map(h => (
                    <th key={h} className="px-5 py-3 text-[10px] font-bold text-on-surface/50 uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/10">
                {loading ? (
                  <tr><td colSpan="7" className="px-5 py-8 text-center text-on-surface/50">Loading…</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan="7" className="px-5 py-8 text-center text-on-surface/50">{data.payments.length === 0 ? 'No payments recorded yet.' : 'No payments match your filter.'}</td></tr>
                ) : rows.map(p => (
                  <tr key={p.id} className="hover:bg-surface-container-high/40 transition-colors align-top">
                    <td className="px-5 py-4">
                      <p className="text-sm font-bold text-on-surface">{p.name}</p>
                      <p className="text-xs text-on-surface/60">{p.email}</p>
                      <p className="text-xs text-on-surface/50">{p.phone || '—'}</p>
                    </td>
                    <td className="px-5 py-4 text-sm text-on-surface/80">
                      {p.service}
                      {p.notes && <p className="text-xs text-on-surface/50 mt-1 max-w-[220px] whitespace-pre-wrap">{p.notes}</p>}
                    </td>
                    <td className="px-5 py-4 text-sm font-bold text-on-surface whitespace-nowrap">{inr(p.amount)}</td>
                    <td className="px-5 py-4">
                      <button onClick={() => copyUtr(p.utr)} title="Copy UTR" className="border-0 bg-transparent p-0 text-left cursor-pointer text-sm font-mono font-bold text-on-surface break-all hover:text-primary">{p.utr}</button>
                    </td>
                    <td className="px-5 py-4 text-xs text-on-surface/60 whitespace-nowrap">{when(p.createdAt)}</td>
                    <td className="px-5 py-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${STATUS_STYLE[p.status] || ''}`}>{p.status}</span>
                      {p.reviewedAt && <p className="text-[10px] text-on-surface/40 mt-1">{when(p.reviewedAt)}</p>}
                      {p.proDays && <p className="text-[10px] font-bold text-primary mt-1">PRO {p.proFrom ? `${day(p.proFrom)} → ${day(p.proUntil)}` : `+${p.proDays} days`}</p>}
                      {p.adminNote && <p className="text-xs text-on-surface/50 mt-1 max-w-[160px]">{p.adminNote}</p>}
                    </td>
                    <td className="px-5 py-4"><Actions p={p} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile cards */}
        <div className="md:hidden flex flex-col gap-3">
          {loading ? (
            <p className="text-on-surface/50 text-sm text-center py-8">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="text-on-surface/50 text-sm text-center py-8">{data.payments.length === 0 ? 'No payments recorded yet.' : 'No payments match your filter.'}</p>
          ) : rows.map(p => (
            <div key={p.id} className="bg-surface-container-low rounded-2xl p-4 border border-on-surface/5">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <p className="font-bold text-on-surface text-sm truncate">{p.name}</p>
                  <p className="text-xs text-on-surface/50 truncate">{p.email}{p.phone ? ` · ${p.phone}` : ''}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase flex-shrink-0 ${STATUS_STYLE[p.status] || ''}`}>{p.status}</span>
              </div>
              <p className="text-sm text-on-surface/80">{p.service} · <b>{inr(p.amount)}</b></p>
              <button onClick={() => copyUtr(p.utr)} title="Copy UTR" className="border-0 bg-transparent p-0 text-left cursor-pointer text-sm font-mono font-bold text-on-surface break-all mt-1">UTR {p.utr}</button>
              {p.notes && <p className="text-xs text-on-surface/50 mt-1 whitespace-pre-wrap">{p.notes}</p>}
              {p.proDays && <p className="text-[11px] font-bold text-primary mt-1">PRO {p.proFrom ? `${day(p.proFrom)} → ${day(p.proUntil)}` : `+${p.proDays} days`}</p>}
              {p.adminNote && <p className="text-xs text-on-surface/50 mt-1">Note: {p.adminNote}</p>}
              <div className="flex items-center justify-between mt-3 pt-2 border-t border-on-surface/5">
                <span className="text-[11px] text-on-surface/40">{when(p.createdAt)}</span>
                <Actions p={p} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {verifying && (() => {
        const v = verifying;
        const n = Number(days);
        const validDays = Number.isInteger(n) && n >= 1 && n <= 3650;
        const up = v.userPro;
        const permanent = !!(up && up.isPro && !up.proExpiresAt);
        const extending = !!(up && up.isPro && up.proExpiresAt && new Date(up.proExpiresAt).getTime() > Date.now());
        const startMs = extending ? new Date(up.proExpiresAt).getTime() : Date.now();
        const endMs = startMs + (validDays ? n : 0) * 86400000;
        return (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => !busyId && setVerifying(null)}>
            <div className="w-full max-w-md bg-surface-container-low rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface/50">Check this payment in your bank / UPI statement</p>

              <div className="mt-3 rounded-xl bg-surface-container-highest/40 p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface/50">UTR / Transaction ID</p>
                <p className="mt-1 text-xl font-mono font-bold text-on-surface break-all select-all">{v.utr}</p>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface/50">Amount to match</p>
                    <p className="text-2xl font-bold text-on-surface">{inr(v.amount)}</p>
                  </div>
                  <button onClick={() => copyUtr(v.utr)} className="px-3 py-1.5 rounded-lg border-0 bg-primary/15 text-primary text-xs font-bold hover:bg-primary/25">{copied ? 'Copied' : 'Copy UTR'}</button>
                </div>
              </div>

              <div className="mt-4 text-sm text-on-surface/80 space-y-0.5">
                <p><b>{v.name}</b> · {v.email}{v.phone ? ` · ${v.phone}` : ''}</p>
                <p>{v.service} · submitted {when(v.createdAt)}</p>
                {v.notes && <p className="text-xs text-on-surface/50 whitespace-pre-wrap">{v.notes}</p>}
              </div>

              {v.grantsPro ? (
                <div className="mt-5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface/50">PRO duration (days)</label>
                  <div className="mt-1 flex items-center gap-2 flex-wrap">
                    <input
                      type="number" min="1" max="3650" value={days} onChange={e => setDays(e.target.value)}
                      className="w-24 bg-surface-container-highest/40 border-none rounded-lg py-2 px-3 text-sm text-on-surface outline-none focus:ring-1 focus:ring-primary/40"
                    />
                    {[30, 90, 180, 365].map(d => (
                      <button key={d} onClick={() => setDays(String(d))} className={`px-2.5 py-1.5 rounded-md border-0 text-xs font-semibold ${Number(days) === d ? 'bg-primary/15 text-primary' : 'bg-surface-container-highest/40 text-on-surface/60 hover:text-on-surface'}`}>{d}d</button>
                    ))}
                  </div>
                  <div className="mt-3 rounded-xl bg-primary/10 p-3 text-sm text-on-surface">
                    {permanent ? (
                      <p>{v.name} already has PRO with no end date, so nothing changes for them. The payment will just be marked verified.</p>
                    ) : validDays ? (
                      <>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-primary">PRO will run</p>
                        <p className="mt-0.5 font-bold">{day(startMs)} → {day(endMs)}</p>
                        <p className="text-xs text-on-surface/60 mt-0.5">{extending ? 'Added after their current PRO ends.' : 'Starts as soon as you verify.'} They switch back to Free automatically after the end date.</p>
                      </>
                    ) : (
                      <p className="text-red-600 dark:text-red-400">Enter a whole number of days between 1 and 3650.</p>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-5 text-xs text-on-surface/50">This service does not include a PRO subscription, so verifying only records the payment.</p>
              )}

              {error && <p className="text-red-600 dark:text-red-400 text-sm mt-3">{error}</p>}

              <div className="mt-6 flex items-center justify-end gap-2">
                <button disabled={busyId === v.id} onClick={() => setVerifying(null)} className="px-4 py-2 rounded-lg border-0 bg-transparent text-on-surface/60 text-sm font-bold hover:text-on-surface">Cancel</button>
                <button disabled={busyId === v.id || (v.grantsPro && !permanent && !validDays)} onClick={() => review(v, 'VERIFIED')} className="px-4 py-2 rounded-lg border-0 bg-emerald-500 text-white text-sm font-bold hover:bg-emerald-600 disabled:opacity-40">
                  {busyId === v.id ? 'Verifying…' : v.grantsPro && !permanent ? 'Money received — Verify & start PRO' : 'Money received — Verify'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
