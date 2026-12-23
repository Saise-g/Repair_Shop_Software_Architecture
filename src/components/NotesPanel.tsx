import { useState } from 'react';
import { ticketsApi } from '../services/api';
import { canDelete } from '../services/me';
import type { TicketNote } from '../types';

const IconLock = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);
const IconPrinter = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 17h10v4H7z" />
  </svg>
);
const IconSend = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M4 12l16-8-6 16-2.5-6.5L4 12z" />
  </svg>
);
const IconSpinner = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

const ROLE_LABEL: Record<string, string> = { ADMIN: 'Amministratore', RECEPTIONIST: 'Receptionist', TECHNICIAN: 'Tecnico' };
const ROLE_CHIP: Record<string, string> = {
  ADMIN: 'bg-rose-100 text-rose-800 ring-rose-200',
  RECEPTIONIST: 'bg-sky-100 text-sky-800 ring-sky-200',
  TECHNICIAN: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
};
const MAX = 2000;

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(new Date()) - startOf(d)) / 86400000);
  const time = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  if (diff === 0) return `oggi · ${time}`;
  if (diff === 1) return `ieri · ${time}`;
  return `${d.toLocaleDateString('it-IT')} · ${time}`;
}

function countLabel(n: number) { return n === 1 ? '1 nota' : `${n} note`; }

function NoteComposer({ tone, placeholder, buttonLabel, onSubmit }: {
  tone: 'internal' | 'client'; placeholder: string; buttonLabel: string; onSubmit: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const internal = tone === 'internal';
  const submit = async () => {
    const value = text.trim();
    if (!value || pending) return;
    setPending(true); setError('');
    try { await onSubmit(value); setText(''); }
    catch { setError('Salvataggio non riuscito. Riprova.'); }
    finally { setPending(false); }
  };
  return (
    <div className={`border-t px-5 py-4 ${internal ? 'border-amber-200 bg-amber-50/40' : 'border-blue-200 bg-blue-50/40'}`}>
      <textarea value={text} maxLength={MAX} rows={3} disabled={pending}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); void submit(); } }}
        placeholder={placeholder}
        className={`w-full resize-y rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 disabled:opacity-60 ${
          internal ? 'border-amber-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-200' : 'border-blue-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-200'
        }`} />
      {error && <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700 ring-1 ring-red-200">{error}</p>}
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-500">{text.length > 0 ? `${text.length}/${MAX} · ` : ''}Ctrl+Invio per salvare</span>
        <button type="button" onClick={() => void submit()} disabled={pending || text.trim().length === 0}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-45 ${
            internal ? 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800' : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
          }`}>
          {pending ? <IconSpinner className="h-4 w-4 animate-spin" /> : <IconSend className="h-4 w-4" />}
          {pending ? 'Salvataggio…' : buttonLabel}
        </button>
      </div>
    </div>
  );
}

function DeleteNote({ onConfirm }: { onConfirm: () => Promise<void> }) {
  const remove = async () => {
    if (!window.confirm('Eliminare questa nota?')) return;
    try { await onConfirm(); }
    catch { window.alert('Eliminazione non riuscita'); }
  };
  return <button type="button" onClick={() => void remove()} className="text-xs font-semibold text-red-600 hover:text-red-700">Elimina</button>;
}

function EmptyState({ tone, children }: { tone: 'internal' | 'client'; children: string }) {
  return (
    <div className={`rounded-lg border border-dashed px-4 py-8 text-center text-sm ${
      tone === 'internal' ? 'border-amber-300 text-amber-700/80' : 'border-blue-300 text-blue-700/80'
    }`}>{children}</div>
  );
}

export default function NotesPanel({ ticketId, notes, onNoteAdded, onNoteDeleted }: {
  ticketId: string; notes: TicketNote[]; onNoteAdded: (note: TicketNote) => void; onNoteDeleted: (id: string) => void;
}) {
  const internal = notes.filter((n) => n.isInternal);
  const client = notes.filter((n) => !n.isInternal);
  const add = (isInternal: boolean) => async (content: string) => {
    const created = await ticketsApi.addNote(ticketId, content, isInternal);
    onNoteAdded(created);
  };
  const remove = (id: string) => async () => {
    await ticketsApi.removeNote(ticketId, id);
    onNoteDeleted(id);
  };
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-amber-200">
        <header className="flex items-start gap-3 border-b border-amber-200 bg-gradient-to-r from-amber-100 via-amber-50 to-white px-5 py-4">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white shadow-sm"><IconLock className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold leading-tight text-amber-950">Note interne</h2>
            <p className="mt-0.5 text-xs text-amber-800">Riservate allo staff · non compaiono su nessun documento stampato</p>
          </div>
          <span className="shrink-0 rounded-full bg-amber-600 px-2.5 py-1 text-xs font-bold text-white">{countLabel(internal.length)}</span>
        </header>
        <div className="scroll-internal max-h-96 space-y-3 overflow-y-auto px-5 py-4">
          {internal.length === 0 ? (
            <EmptyState tone="internal">Nessuna nota interna. Usa questo spazio per diagnosi, ricambi da ordinare e passaggi tra tecnici.</EmptyState>
          ) : (
            internal.map((note) => {
              const roles = note.author?.roles ?? (note.author?.role ? [note.author.role] : []);
              return (
                <article key={note.id} className="rounded-lg border-l-4 border-amber-500 bg-amber-50/70 px-4 py-3 ring-1 ring-amber-100 transition hover:bg-amber-50 hover:ring-amber-300">
                  <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-sm font-bold text-amber-950">{note.author?.name} {note.author?.surname}</span>
                    {note.author?.username && (
                      <span title={`Account: ${note.author.username}`} className="rounded bg-amber-200/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-900">@{note.author.username}</span>
                    )}
                    {roles.map((r) => (
                      <span key={r} className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${ROLE_CHIP[r] ?? 'bg-slate-100 text-slate-700 ring-slate-200'}`}>
                        {ROLE_LABEL[r] ?? r}
                      </span>
                    ))}
                    <span className="ml-auto text-xs text-amber-700/90">{formatWhen(note.createdAt)}</span>
                    {canDelete(note.authorId) && <DeleteNote onConfirm={remove(note.id)} />}
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{note.content}</p>
                </article>
              );
            })
          )}
        </div>
        <NoteComposer tone="internal" placeholder="Diagnosi, ricambi ordinati, passaggi di consegna tra tecnici…" buttonLabel="Aggiungi nota interna" onSubmit={add(true)} />
      </section>

      <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-blue-200">
        <header className="flex items-start gap-3 border-b border-blue-200 bg-gradient-to-r from-blue-100 via-blue-50 to-white px-5 py-4">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm"><IconPrinter className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold leading-tight text-blue-950">Note per il cliente</h2>
            <p className="mt-0.5 text-xs text-blue-800">Visibili al cliente · riportate nel «Modulo di ritiro» in stampa</p>
          </div>
          <span className="shrink-0 rounded-full bg-blue-600 px-2.5 py-1 text-xs font-bold text-white">{countLabel(client.length)}</span>
        </header>
        <div className="scroll-client max-h-96 space-y-3 overflow-y-auto px-5 py-4">
          {client.length === 0 ? (
            <EmptyState tone="client">Nessuna nota per il cliente. Scrivi qui tempi di lavorazione, preventivi e aggiornamenti: finiranno sul documento di ritiro.</EmptyState>
          ) : (
            client.map((note) => (
              <article key={note.id} className="rounded-lg border-l-4 border-blue-500 bg-blue-50/60 px-4 py-3 ring-1 ring-blue-100 transition hover:bg-blue-50 hover:ring-blue-300">
                <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm font-semibold text-blue-950">{note.author?.name} {note.author?.surname}</span>
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-700 ring-1 ring-blue-200">visibile al cliente</span>
                  <span className="ml-auto text-xs text-blue-700/90">{formatWhen(note.createdAt)}</span>
                    {canDelete(note.authorId) && <DeleteNote onConfirm={remove(note.id)} />}
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{note.content}</p>
              </article>
            ))
          )}
        </div>
        <NoteComposer tone="client" placeholder="Tempi di riparazione, importo preventivato, esito del collaudo…" buttonLabel="Aggiungi nota cliente" onSubmit={add(false)} />
      </section>
    </div>
  );
}
