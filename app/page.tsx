'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Msg = { role: 'user' | 'assistant'; content: string };
type Ledger = {
  expenses: { id: number; description: string; paidBy: string; amount: string; splitWith: string[] }[];
  total: string;
  balances: { person: string; cents: number; amount: string }[];
};

export default function Home() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const fault = useRef<string | null>(null);

  const loadLedger = useCallback(async () => {
    const r = await fetch('/api/ledger', { cache: 'no-store' });
    setLedger(await r.json());
  }, []);

  useEffect(() => {
    fault.current = new URLSearchParams(window.location.search).get('fault');
    let live = true;
    fetch('/api/ledger', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => live && setLedger(d));
    return () => {
      live = false;
    };
  }, []);

  async function send(history: Msg[]) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: history, fault: fault.current }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Something went wrong.');
      setMessages([...history, { role: 'assistant', content: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
      loadLedger();
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const history: Msg[] = [...messages, { role: 'user', content: text }];
    setMessages(history);
    setInput('');
    send(history);
  }

  return (
    <main className="mx-auto grid max-w-5xl gap-6 p-6 md:grid-cols-[1fr_340px]">
      <section aria-labelledby="chat-title" className="flex min-h-[70vh] flex-col rounded-xl border border-zinc-200 bg-white">
        <h1 id="chat-title" className="border-b border-zinc-200 px-4 py-3 text-lg font-semibold">
          Trip expenses assistant
        </h1>
        <ol role="log" aria-label="Conversation" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 && (
            <li className="text-sm text-zinc-500">Tell me who paid for what, e.g. &ldquo;Ana paid $84 for dinner, split between all of us.&rdquo;</li>
          )}
          {messages.map((m, i) => (
            <li
              key={i}
              aria-label={m.role === 'user' ? 'You' : 'Assistant'}
              className={m.role === 'user' ? 'ml-auto w-fit max-w-[85%] rounded-lg bg-zinc-900 px-3 py-2 text-white' : 'w-fit max-w-[85%] rounded-lg bg-zinc-100 px-3 py-2'}
            >
              {m.content}
            </li>
          ))}
          {busy && (
            <li role="status" className="text-sm text-zinc-500">
              Thinking…
            </li>
          )}
        </ol>
        {error && (
          <div role="alert" className="mx-4 mb-2 flex items-center justify-between rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
            <button type="button" className="font-medium underline" onClick={() => send(messages)}>
              Retry
            </button>
          </div>
        )}
        <form onSubmit={onSubmit} className="flex gap-2 border-t border-zinc-200 p-3">
          <label htmlFor="msg" className="sr-only">
            Message
          </label>
          <input
            id="msg"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ana paid $84 for dinner, split 3 ways"
            className="flex-1 rounded-lg border border-zinc-300 px-3 py-2"
            autoComplete="off"
          />
          <button type="submit" disabled={busy || !input.trim()} className="rounded-lg bg-zinc-900 px-4 py-2 text-white disabled:opacity-40">
            Send
          </button>
        </form>
      </section>

      <aside aria-labelledby="ledger-title" className="space-y-4">
        <h2 id="ledger-title" className="text-lg font-semibold">
          Ledger
        </h2>
        <table className="w-full text-sm">
          <caption className="sr-only">Expenses</caption>
          <thead>
            <tr className="text-left text-zinc-500">
              <th scope="col">What</th>
              <th scope="col">Paid by</th>
              <th scope="col">Split</th>
              <th scope="col" className="text-right">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {ledger?.expenses.map((e) => (
              <tr key={e.id} className="border-t border-zinc-100">
                <td>{e.description}</td>
                <td>{e.paidBy}</td>
                <td>{e.splitWith.length} ways</td>
                <td className="text-right tabular-nums">{e.amount}</td>
              </tr>
            ))}
            {ledger && ledger.expenses.length === 0 && (
              <tr>
                <td colSpan={4} className="py-2 text-zinc-500">
                  No expenses yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="flex justify-between border-t border-zinc-200 pt-2 font-semibold">
          <span id="total-label">Trip total</span>
          <output aria-labelledby="total-label" className="tabular-nums">
            {ledger?.total ?? '…'}
          </output>
        </p>
        <ul aria-label="Balances" className="space-y-1 text-sm">
          {ledger?.balances.map((b) => (
            <li key={b.person} className="flex justify-between">
              <span>{b.person}</span>
              <span className="tabular-nums">{b.cents === 0 ? 'settled' : b.cents > 0 ? `is owed ${b.amount}` : `owes ${b.amount.slice(1)}`}</span>
            </li>
          ))}
        </ul>
      </aside>
    </main>
  );
}
