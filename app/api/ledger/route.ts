import { PEOPLE, balances, listExpenses, money, totalCents } from '@/lib/ledger';

// The ledger as the page shows it. Tests also read it to check what the agent really saved.
export async function GET() {
  const rows = listExpenses();
  const b = balances(rows);
  return Response.json({
    expenses: rows.map((e) => ({ ...e, amount: money(e.amountCents) })),
    total: money(totalCents(rows)),
    balances: PEOPLE.map((p) => ({ person: p, cents: b[p], amount: money(b[p]) })),
  });
}
