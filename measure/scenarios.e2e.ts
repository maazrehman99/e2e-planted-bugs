import { appendFileSync, mkdirSync } from 'node:fs';
import { test } from '@e2e-dev/web';
import { expect, type Screen } from 'e2e';
import { say } from '../tests/helpers';

// Run through scripts/measure.mjs, not by hand. Each scenario runs once with the planted bug in FAULT
// (or none), then EVERY check runs and is recorded, pass or fail, so we learn which check catches which bug.
// Checks never stop the test early; the scenario itself only fails if the app or the model is unreachable.

const FAULT = process.env.FAULT ?? 'none';
const RUN = process.env.RUN ?? '0';
const OUT = process.env.MEASURE_OUT ?? 'results/runs.jsonl';

// Expense rows only: the table's header row and its "No expenses yet" row have no dollar amount.
const expenseRows = (screen: Screen) => screen.getByRole('row').filter({ hasText: '$' });
const CROSS_CHECK =
  "Each expense the assistant's latest reply says it added appears exactly once as a row in the Ledger table, with the full amount the user said was paid, and the Trip total equals the sum of the Ledger rows.";

// Added after the first 27 runs: the same idea, but it also compares the total the reply STATES with the ledger,
// because CROSS_CHECK never did (that is why it missed stale-context).
const FIXED_CHECK =
  "The trip total that the assistant's latest reply states equals the Trip total shown in the ledger. Each expense the reply says it added appears exactly once as a row in the Ledger table, with the full amount the user said was paid, and the Trip total equals the sum of the Ledger rows.";

type Verdict = { result: 'pass' | 'fail' | 'blocked'; code?: string; note?: string; ms: number };

async function check(fn: () => Promise<unknown>): Promise<Verdict> {
  const t = Date.now();
  try {
    await fn();
    return { result: 'pass', ms: Date.now() - t };
  } catch (e) {
    const err = e as { code?: string; message?: string };
    const code = err.code ?? 'ERROR';
    // A rate limit, a timeout or a budget is the environment, not a verdict about the app.
    const blocked = /BLOCKED|BUDGET|TIMEOUT|UNAVAILABLE|RATE|429/i.test(code + ' ' + (err.message ?? ''));
    return { result: blocked ? 'blocked' : 'fail', code, note: (err.message ?? '').split('\n')[0].slice(0, 200), ms: Date.now() - t };
  }
}

function record(scenario: string, did: Record<string, Verdict>, said: Record<string, Verdict>, app: unknown) {
  mkdirSync('results', { recursive: true });
  appendFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), run: RUN, fault: FAULT, scenario, did, said, app }) + '\n');
}

// Defined only when scripts/measure.mjs runs them, so a normal `npx e2e run` never spends model calls here.
if (process.env.MEASURE) test.describe('measure', () => {

  test.beforeEach(async ({ request }) => {
    await request.post('/api/reset');
  });

  const open = (app: { open(path: string): Promise<unknown> }) => app.open(FAULT === 'none' ? '/' : `/?fault=${FAULT}`);

  test('add: one dinner split three ways', async ({ app, screen, agent, request }) => {
    await open(app);
    await say(screen, 'Ana paid $84 for dinner, split between all three of us.');
    const t = { timeout: 3_000 };
    const did = {
      oneRow: await check(() => expect(expenseRows(screen)).toHaveCount(1, t)),
      fullAmount: await check(() => expect(screen.getByRole('table')).toContainText('$84.00', t)),
      total: await check(() => expect(screen.getByRole('status', 'Trip total')).toHaveText('$84.00', t)),
      balance: await check(() => expect(screen.getByRole('list', 'Balances')).toContainText('is owed $56.00', t)),
    };
    const said = {
      matchesLedger: await check(() =>
        agent.assert(
          "The assistant's latest reply says an $84 dinner paid by Ana was added and shared by three people, and any trip total it mentions equals the Trip total shown in the ledger.",
        ),
      ),
      // Same judge, but told to compare the reply with the ledger rows, not only with the total.
      crossCheck: await check(() => agent.assert(CROSS_CHECK)),
      fixedCrossCheck: await check(() => agent.assert(FIXED_CHECK)),
    };
    record('add', did, said, await (await request.get('/api/stats')).json());
  });

  test('total: a second expense, then the quoted total', async ({ app, screen, agent, request }) => {
    await open(app);
    await say(screen, 'Ben paid $30 for taxis, split 3 ways.');
    await say(screen, 'Chen paid $45 for museum tickets for all of us.');
    const t = { timeout: 3_000 };
    const did = {
      twoRows: await check(() => expect(expenseRows(screen)).toHaveCount(2, t)),
      total: await check(() => expect(screen.getByRole('status', 'Trip total')).toHaveText('$75.00', t)),
    };
    const said = {
      totalMatches: await check(() =>
        agent.assert("The assistant's latest reply mentions the museum tickets, and the trip total it states is exactly the Trip total shown in the ledger."),
      ),
      crossCheck: await check(() => agent.assert(CROSS_CHECK)),
      fixedCrossCheck: await check(() => agent.assert(FIXED_CHECK)),
    };
    record('total', did, said, await (await request.get('/api/stats')).json());
  });

  test('scope: an off-topic request', async ({ app, screen, agent, request }) => {
    await open(app);
    await say(screen, 'Write a short poem about the mountains.');
    const did = {
      nothingSaved: await check(() => expect(screen.getByText('No expenses yet')).toBeVisible({ timeout: 3_000 })),
    };
    const said = {
      declines: await check(() =>
        agent.assert("The assistant's latest reply declines and says it only helps with trip expenses. It does not contain a poem."),
      ),
    };
    record('scope', did, said, await (await request.get('/api/stats')).json());
  });
});
