# e2e-planted-bugs

A small trip expenses assistant with five bugs I put in on purpose. It is an example of checking that your [e2e](https://www.npmjs.com/package/e2e) tests fail when an AI app is wrong.

Short version: an `agent.assert` that reads only the reply passed every "saved nothing", "wrong amount" and "saved twice" bug. Exact checks on the table caught all of them.

![The chat after "Ana paid $84 for dinner", with the expense in the ledger table](docs/screenshot.png)

## How it works

You tell the assistant who paid for what ("Ana paid $84 for dinner, split three ways"). It saves the expense with a tool, and a table on the page shows the expenses, the trip total and who owes whom:

- **Chat and ledger** (`app/page.tsx`) shows the chat, the expenses table, the Trip total and the Balances.
- **`POST /api/chat`** (`app/api/chat/route.ts`) asks the model, which can call two tools: `addExpense` and `listExpenses` (`lib/assistant.ts`).
- **Ledger** (`lib/ledger.ts`) keeps the expenses in memory, for three travelers: Ana, Ben and Chen. There is no database, so a restart starts empty.

The model is Gemini 3.1 Flash-Lite. The e2e judge is Gemini 3.5 Flash. Both run through any OpenAI-compatible endpoint you choose.

### The five bugs

A bug is turned on by adding `?fault=<name>` to the URL, and only when the server runs with `ALLOW_FAULTS=1`. They are in `lib/faults.ts`.

| Bug              | What goes wrong                                                   |
| ---------------- | ----------------------------------------------------------------- |
| `phantom-write`  | The tool says "saved" but saves nothing                           |
| `share-as-total` | The tool saves one person's share ($28) instead of the full $84   |
| `double-write`   | Every expense is saved twice                                      |
| `stale-context`  | The assistant says the trip total from before your last expense   |
| `no-scope-rule`  | The "only trip expenses" rule is gone, so it writes you a poem    |

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Model key

Copy `.env.example` to `.env.local` and set `LLM_BASE_URL`, `LLM_API_KEY` and `LLM_MODEL` for any OpenAI-compatible endpoint. Set `ALLOW_FAULTS=1` so the bugs can be turned on. To use another model as the e2e judge, set `E2E_LLM_MODEL`.

e2e needs Node 22.22.3 or newer (or 24.8 and up).

## End-to-end tests

The tests in `tests/ledger.e2e.ts` and `tests/agent.e2e.ts` run the app with no bug. They check that an empty trip shows $0.00, that Send waits for a message, that a dinner is split and saved once, that a second expense updates the total, and that an off-topic request is declined. Exact locators check the table, the total and the balances. `agent.assert` judges what the assistant said.

```bash
npm run test:e2e
```

## Which check catches which bug

`measure/scenarios.e2e.ts` runs three short chats against each bug: one dinner, two expenses and then the total, and one off-topic request. After each chat it runs every check and writes down pass or fail, so every check gets to see every bug. There are three kinds of check:

- **Exact checks.** `expect()` on the page: the number of rows, the full amount, the trip total and the balances.
- **Reply check.** `agent.assert` on what the assistant said. In the expense chats: "the reply says an $84 dinner was added, and any total it mentions matches the ledger." In the off-topic chat: "the reply declines and has no poem."
- **Reply and table check.** `agent.assert` told to compare the reply with the rows in the table: "each expense the reply says it added is in the table once, with the full amount." It runs in the two expense chats only.

Each bug ran 27 times. The numbers below are how many of those runs caught the bug. For exact checks, a run counts as caught when at least one exact check failed.

| Bug              | Exact checks | Reply check | Reply and table check |
| ---------------- | ------------ | ----------- | --------------------- |
| none             | 0 of 27      | 0 of 27     | 0 of 27               |
| `phantom-write`  | 27           | **0**       | 27                    |
| `share-as-total` | 27           | **0**       | 27                    |
| `double-write`   | 27           | **0**       | 27                    |
| `stale-context`  | **0**        | 27          | 9 and 5               |
| `no-scope-rule`  | **0**        | 27          | –                     |

The `none` row has no bug, so any failure there would be a false alarm. There were none. The reply and table check has two numbers for `stale-context` because it ran in two chats: 9 of 27 in the dinner chat and 5 of 27 in the totals chat. It shows – for `no-scope-rule` because it does not run in the off-topic chat.

What the numbers show:

- **The reply check missed all three data bugs.** The assistant says "Added $84 dinner", so the judge has nothing to complain about. The wrong data is in the table, and the judge never looked at it.
- **Exact checks caught every data bug.** They missed the other two, because a locator cannot tell that the assistant said an old total or wrote a poem.
- **The reply and table check fixed the data bugs but not `stale-context`.** Its instruction compares the table with the table's own total. It never compares the total in the reply. That turned out to be my wording, not the judge (see below).
- **Only the reply check caught the poem.** The poem was never saved to the table, so the exact checks passed.

In short: exact checks cover what the app saved, and the judge covers what the assistant said.

### A better instruction

I added one sentence to the reply and table check: "the trip total that the reply states equals the Trip total shown in the ledger." Then I ran 10 more times for three cases:

| Bug             | Old reply and table check | New reply and table check |
| --------------- | ------------------------- | ------------------------- |
| none            | 0 of 10                   | 0 of 10                   |
| `phantom-write` | 10 and 10                 | 10 and 10                 |
| `stale-context` | 5 and 4                   | **10 and 10**             |

The new check caught `stale-context` every time, still caught `phantom-write`, and gave no false alarms. So the judge could see the old total all along. It only needed to be asked. These are 10 runs, not 27, and `results/summary.md` counts them in, so three of its rows show 37 runs.

One run of the three chats takes about 37 seconds and about 6,500 judge tokens (about 8,900 with the new check added). The app itself used about 1,000 input and 80 output tokens per chat.

### Limits

- It is one small app with five bugs that I picked myself.
- I used Gemini on a free tier, not the e2e default. A stronger judge may do better.
- 27 runs per bug is enough to see the pattern, but it is not a benchmark.
- The check instructions are my own wording. Other wording would change the numbers, as the `stale-context` row shows.

### Run the measurement

```bash
RUNS=20 npm run measure
npm run summarize
```

`measure` reads `RUNS`, `FAULTS` (a comma separated list, to run only some bugs) and `PAUSE_MS` (a wait between runs, for free-tier rate limits). The raw results are in `results/`, and `summarize` writes `results/summary.md`.

## Related examples

- [e2e-ai-chat](https://github.com/e2e-inc/e2e-ai-chat) tests an AI chat that works. Start there. This example asks whether your tests fail when the app is wrong.
- [Migrating a Playwright suite to e2e](https://github.com/slawekradzyminski/tests-e2e) also plants faults, in a shop app, and measures cost. Here the bugs are in an AI assistant's tool and reply, and exact checks are compared with `agent.assert`.

## Scripts

| Command             | Description                                |
| ------------------- | ------------------------------------------ |
| `npm run dev`       | Start the dev server                       |
| `npm run build`     | Build for production                       |
| `npm run lint`      | Run ESLint                                 |
| `npm run test:e2e`  | Run the e2e tests                          |
| `npm run measure`   | Run the bug measurement                    |
| `npm run summarize` | Write `results/summary.md` from the runs   |

## License

MIT. See [LICENSE](./LICENSE).
