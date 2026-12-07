import React, { useState, useEffect, useMemo } from 'react';
import { apiFetch } from '../../utils/api';

const isExpert = (a) => a.user?.role === 'ADMIN';
const levelOf = (q) => (q.user?.role === 'ADMIN' ? 'Admin' : q.user?.ugOrPg === 'PG' ? 'PG' : 'UG');
const hasExpertAnswer = (q) => (q.answers || []).some(isExpert);
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const TABS = [
  { id: 'needs', label: 'Needs answer', icon: 'pending_actions', test: (q) => q.status !== 'REJECTED' && !hasExpertAnswer(q) },
  { id: 'answered', label: 'Answered', icon: 'task_alt', test: (q) => q.status !== 'REJECTED' && hasExpertAnswer(q) },
  { id: 'hidden', label: 'Hidden', icon: 'visibility_off', test: (q) => q.status === 'REJECTED' },
  { id: 'all', label: 'All', icon: 'forum', test: () => true },
];

export default function AdminQA() {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('needs');
  const [level, setLevel] = useState('All');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState({});          // questionId -> reply text (open composer when key exists)
  const [editing, setEditing] = useState(null);    // { id, content } answer being edited
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    apiFetch('/qa?all=1')
      .then(setQuestions)
      .catch(() => setError('Could not load questions.'))
      .finally(() => setLoading(false));
  }, []);

  const patchQuestion = (id, fn) => setQuestions(qs => qs.map(q => (q.id === id ? fn(q) : q)));

  const run = async (key, fn) => {
    setBusy(key); setError('');
    try { await fn(); } catch (err) { setError(err?.message || 'Something went wrong. Please try again.'); }
    finally { setBusy(null); }
  };

  const postAnswer = (q) => {
    const content = (draft[q.id] || '').trim();
    if (!content) return;
    run(`a-${q.id}`, async () => {
      const answer = await apiFetch(`/qa/question/${q.id}/answer`, { method: 'POST', body: JSON.stringify({ content }) });
      patchQuestion(q.id, x => ({ ...x, status: 'APPROVED', answers: [answer, ...x.answers] }));   // expert answers sort first
      setDraft(d => { const n = { ...d }; delete n[q.id]; return n; });
    });
  };

  const saveEdit = (q) => {
    const content = (editing?.content || '').trim();
    if (!content) return;
    run(`e-${editing.id}`, async () => {
      const updated = await apiFetch(`/qa/answer/${editing.id}`, { method: 'PATCH', body: JSON.stringify({ content }) });
      patchQuestion(q.id, x => ({ ...x, answers: x.answers.map(a => (a.id === editing.id ? { ...a, content: updated.content } : a)) }));
      setEditing(null);
    });
  };

  const deleteAnswer = (q, a) => {
    const who = isExpert(a) ? 'this expert answer' : `${a.user?.name || 'this student'}'s public answer`;
    if (!window.confirm(`Remove ${who}? It disappears for everyone.`)) return;
    run(`d-${a.id}`, async () => {
      await apiFetch(`/qa/answer/${a.id}`, { method: 'DELETE' });
      patchQuestion(q.id, x => ({ ...x, answers: x.answers.filter(y => y.id !== a.id) }));
    });
  };

  const setStatus = (q, status) =>
    run(`s-${q.id}`, async () => {
      await apiFetch(`/qa/question/${q.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      patchQuestion(q.id, x => ({ ...x, status }));
    });

  const deleteQuestion = (q) => {
    if (!window.confirm('Permanently delete this question and all of its answers? This cannot be undone.')) return;
    run(`x-${q.id}`, async () => {
      await apiFetch(`/qa/question/${q.id}`, { method: 'DELETE' });
      setQuestions(qs => qs.filter(x => x.id !== q.id));
    });
  };

  const counts = useMemo(() => Object.fromEntries(TABS.map(t => [t.id, questions.filter(t.test).length])), [questions]);

  const visible = useMemo(() => {
    const t = TABS.find(x => x.id === tab);
    const needle = search.trim().toLowerCase();
    const list = questions.filter(q => {
      if (!t.test(q)) return false;
      if (level !== 'All' && levelOf(q) !== level) return false;
      if (!needle) return true;
      return q.content.toLowerCase().includes(needle)
        || (q.user?.name || '').toLowerCase().includes(needle)
        || (q.answers || []).some(a => a.content.toLowerCase().includes(needle));
    });
    // the queue is worked oldest-first; everything else newest-first
    return list.sort((a, b) => (tab === 'needs' ? 1 : -1) * (new Date(a.createdAt) - new Date(b.createdAt)));
  }, [questions, tab, level, search]);

  return (
    <>
      <header className="sticky top-0 right-0 w-full min-h-20 bg-[var(--surface)]/80 backdrop-blur-md z-40 flex flex-wrap justify-between items-center gap-3 px-6 md:px-10 py-3 font-['Space_Grotesk'] font-medium">
        <h2 className="text-xl font-bold text-on-surface tracking-tight">Q/A Management</h2>
        <div className="relative w-full md:w-96">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface/50 text-sm">search</span>
          <input
            className="w-full bg-surface-container-low border-none rounded-full py-2 pl-10 pr-4 text-sm focus:ring-1 focus:ring-primary/40 text-on-surface placeholder-on-surface/40 transition-all"
            placeholder="Search questions, students or answers..."
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </header>

      <div className="px-6 md:px-10 pb-10 overflow-y-auto h-[calc(100vh-80px)]">
        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap gap-2" role="tablist">
            {TABS.map(t => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                  tab === t.id ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface/70 hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-base">{t.icon}</span>
                {t.label}
                <span className={`text-xs px-1.5 rounded-full ${tab === t.id ? 'bg-on-primary/20' : 'bg-on-surface/10'}`}>{counts[t.id]}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 bg-surface-container-low rounded-full p-1">
            {['All', 'UG', 'PG'].map(l => (
              <button
                key={l}
                onClick={() => setLevel(l)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${level === l ? 'bg-surface-container-highest text-on-surface' : 'text-on-surface/50 hover:text-on-surface'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 px-4 py-3 text-sm">
            <span>{error}</span>
            <button onClick={() => setError('')} className="font-bold">Dismiss</button>
          </div>
        )}

        {loading ? (
          <p className="text-on-surface/60">Loading questions...</p>
        ) : visible.length === 0 ? (
          <div className="text-center py-16 text-on-surface/50">
            <span className="material-symbols-outlined text-5xl mb-2 block">{tab === 'needs' ? 'celebration' : 'inbox'}</span>
            {tab === 'needs' && !search && level === 'All' ? 'All caught up. Every question has an expert answer.' : 'No questions match.'}
          </div>
        ) : (
          <div className="flex flex-col gap-4 max-w-4xl">
            {visible.map(q => {
              const composing = Object.prototype.hasOwnProperty.call(draft, q.id);
              return (
                <article key={q.id} className="bg-surface-container rounded-2xl border border-on-surface/5 p-5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-3 text-xs text-on-surface/60">
                    <span className="w-7 h-7 rounded-full bg-surface-container-high flex items-center justify-center font-bold text-on-surface">{(q.user?.name || '?')[0]}</span>
                    <span className="font-semibold text-on-surface">{q.user?.name || 'Unknown'}</span>
                    <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-bold uppercase text-[10px]">{levelOf(q)}</span>
                    {q.status === 'REJECTED' && <span className="px-2 py-0.5 rounded bg-red-500/10 text-red-600 dark:text-red-400 font-bold uppercase text-[10px]">Hidden</span>}
                    <span className="ml-auto">{fmtDate(q.createdAt)}</span>
                  </div>

                  <p className="text-on-surface font-medium leading-relaxed whitespace-pre-wrap break-words">{q.content}</p>

                  {/* Answers */}
                  {q.answers?.length > 0 && (
                    <ul className="mt-4 flex flex-col gap-2 list-none p-0">
                      {q.answers.map(a => (
                        <li key={a.id} className={`rounded-xl px-4 py-3 text-sm ${isExpert(a) ? 'bg-primary/5 border border-primary/20' : 'bg-surface-container-low border border-on-surface/5'}`}>
                          <div className="flex items-center gap-2 mb-1 text-xs text-on-surface/60">
                            <span className="font-semibold text-on-surface">{a.user?.name || 'Unknown'}</span>
                            {isExpert(a)
                              ? <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary font-bold uppercase text-[10px]">Expert</span>
                              : <span className="px-1.5 py-0.5 rounded bg-on-surface/10 font-bold uppercase text-[10px]">Public</span>}
                            <span>{fmtDate(a.createdAt)}</span>
                            <span className="ml-auto flex items-center gap-1">
                              {isExpert(a) && editing?.id !== a.id && (
                                <button onClick={() => setEditing({ id: a.id, content: a.content })} className="p-1 rounded hover:bg-on-surface/10" title="Edit answer">
                                  <span className="material-symbols-outlined text-base">edit</span>
                                </button>
                              )}
                              <button
                                onClick={() => deleteAnswer(q, a)}
                                disabled={busy === `d-${a.id}`}
                                className="p-1 rounded hover:bg-red-500/10 text-red-600 dark:text-red-400 disabled:opacity-40"
                                title={isExpert(a) ? 'Remove answer' : 'Remove public answer'}
                              >
                                <span className="material-symbols-outlined text-base">delete</span>
                              </button>
                            </span>
                          </div>
                          {editing?.id === a.id ? (
                            <div>
                              <textarea
                                autoFocus
                                className="w-full h-24 bg-surface-container border border-on-surface/10 rounded-lg p-3 text-on-surface focus:ring-1 focus:ring-primary focus:outline-none resize-y"
                                value={editing.content}
                                onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                                onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') saveEdit(q); if (e.key === 'Escape') setEditing(null); }}
                              />
                              <div className="flex justify-end gap-2 mt-2">
                                <button onClick={() => setEditing(null)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-on-surface/60 hover:text-on-surface">Cancel</button>
                                <button onClick={() => saveEdit(q)} disabled={!editing.content.trim() || busy === `e-${a.id}`} className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold disabled:opacity-40">Save</button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-on-surface/90 whitespace-pre-wrap break-words">{a.content}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Inline composer */}
                  {composing && (
                    <div className="mt-4">
                      <textarea
                        autoFocus
                        className="w-full h-28 bg-surface-container-low border border-on-surface/10 rounded-lg p-3 text-on-surface placeholder-on-surface/40 focus:ring-1 focus:ring-primary focus:outline-none resize-y"
                        placeholder="Type your answer. Ctrl+Enter to post."
                        value={draft[q.id]}
                        onChange={(e) => setDraft(d => ({ ...d, [q.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') postAnswer(q);
                          if (e.key === 'Escape') setDraft(d => { const n = { ...d }; delete n[q.id]; return n; });
                        }}
                      />
                      <div className="flex justify-end gap-2 mt-2">
                        <button onClick={() => setDraft(d => { const n = { ...d }; delete n[q.id]; return n; })} className="px-3 py-1.5 rounded-lg text-xs font-bold text-on-surface/60 hover:text-on-surface">Cancel</button>
                        <button onClick={() => postAnswer(q)} disabled={!(draft[q.id] || '').trim() || busy === `a-${q.id}`} className="px-4 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold disabled:opacity-40">Post answer</button>
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-4 pt-3 border-t border-on-surface/5 flex flex-wrap items-center gap-2">
                    {!composing && q.status !== 'REJECTED' && (
                      <button onClick={() => setDraft(d => ({ ...d, [q.id]: '' }))} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-primary-container to-primary text-white text-xs font-bold hover:opacity-90">
                        <span className="material-symbols-outlined text-base">reply</span>
                        {hasExpertAnswer(q) ? 'Add another answer' : 'Answer'}
                      </button>
                    )}
                    <span className="flex-1" />
                    {q.status === 'REJECTED' ? (
                      <button onClick={() => setStatus(q, 'APPROVED')} disabled={busy === `s-${q.id}`} className="px-3 py-2 rounded-lg bg-surface-container-highest text-xs font-bold text-on-surface hover:opacity-80">Restore</button>
                    ) : (
                      <button onClick={() => setStatus(q, 'REJECTED')} disabled={busy === `s-${q.id}`} className="flex items-center gap-1 px-3 py-2 rounded-lg bg-surface-container-highest text-xs font-bold text-on-surface/80 hover:text-on-surface" title="Hide this question from students">
                        <span className="material-symbols-outlined text-base">visibility_off</span> Hide
                      </button>
                    )}
                    <button onClick={() => deleteQuestion(q)} disabled={busy === `x-${q.id}`} className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-500/10" title="Delete permanently">
                      <span className="material-symbols-outlined text-base">delete_forever</span> Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
