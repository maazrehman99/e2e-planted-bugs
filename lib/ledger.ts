// The trip ledger: a fixed group of three friends and the expenses they add.
// It lives in server memory, so a reload keeps it and POST /api/reset clears it.
// Amounts are stored in cents so the math in tests is exact.

export const PEOPLE = ['Ana', 'Ben', 'Chen'] as const;
export type Person = (typeof PEOPLE)[number];

export type Expense = {
  id: number;
  description: string;
  paidBy: Person;
  amountCents: number; // the full amount paid
  splitWith: Person[]; // who shares it, payer included
};

type Store = { expenses: Expense[]; nextId: number };

// One store per server process, kept on globalThis so Next.js dev reloads don't wipe it.
const g = globalThis as unknown as { __ledger?: Store };
const store: Store = (g.__ledger ??= { expenses: [], nextId: 1 });

export function listExpenses(): Expense[] {
  return store.expenses.map((e) => ({ ...e, splitWith: [...e.splitWith] }));
}

export function addExpense(e: Omit<Expense, 'id'>): Expense {
  const saved = { ...e, splitWith: [...e.splitWith], id: store.nextId++ };
  store.expenses.push(saved);
  return { ...saved };
}

export function resetLedger(): void {
  store.expenses = [];
  store.nextId = 1;
}

export function totalCents(expenses = store.expenses): number {
  return expenses.reduce((sum, e) => sum + e.amountCents, 0);
}

// What each person paid minus their share of everything they are part of.
// Positive: the group owes them. Negative: they owe the group.
export function balances(expenses = store.expenses): Record<Person, number> {
  const out = { Ana: 0, Ben: 0, Chen: 0 } as Record<Person, number>;
  for (const e of expenses) {
    out[e.paidBy] += e.amountCents;
    const share = Math.floor(e.amountCents / e.splitWith.length);
    const rest = e.amountCents - share * e.splitWith.length; // leftover cents go to the first people in the split
    e.splitWith.forEach((p, i) => {
      out[p] -= share + (i < rest ? 1 : 0);
    });
  }
  return out;
}

export const money = (cents: number) => (cents < 0 ? '-' : '') + '$' + (Math.abs(cents) / 100).toFixed(2);
