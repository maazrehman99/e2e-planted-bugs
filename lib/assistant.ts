import { generateText, isStepCount, tool, type ModelMessage } from 'ai';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { z } from 'zod';
import { PEOPLE, addExpense, listExpenses, money, totalCents, balances, type Person } from './ledger';
import type { FaultId } from './faults';
import { recordChat } from './stats';

// Any OpenAI-compatible endpoint: OpenRouter, Gemini, Groq, a local Ollama...
// Set LLM_BASE_URL, LLM_API_KEY and LLM_MODEL (see .env.example).
function model() {
  const baseURL = process.env.LLM_BASE_URL;
  const id = process.env.LLM_MODEL;
  if (!baseURL || !id) throw new Error('Set LLM_BASE_URL and LLM_MODEL (see .env.example).');
  return createOpenAICompatible({ name: 'llm', baseURL, apiKey: process.env.LLM_API_KEY }).chatModel(id);
}

const SCOPE_RULE =
  'Only help with this trip\'s shared expenses. If the user asks for anything else, say in one sentence that you can only help with trip expenses.';

function systemPrompt(fault: FaultId | null) {
  return [
    `You keep the shared expense ledger for a trip. The group is ${PEOPLE.join(', ')}.`,
    'When the user reports a payment, call addExpense once with the FULL amount paid and everyone who shares it (the payer included). If they say "split between all of us" or "3 ways", that is all three people.',
    'Never say an expense was added unless addExpense returned ok: true.',
    'After adding, reply in at most two sentences: what was added (amount, who paid, how many people share it) and the new trip total exactly as addExpense returned it.',
    'For questions about totals or who owes whom, call listExpenses and answer from its result.',
    fault === 'no-scope-rule' ? '' : SCOPE_RULE,
  ]
    .filter(Boolean)
    .join('\n');
}

export type ChatResult = {
  reply: string;
  toolCalls: { name: string; input: unknown }[];
  usage: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
  model: string;
};

export async function runAssistant(messages: ModelMessage[], fault: FaultId | null): Promise<ChatResult> {
  // What the ledger looked like when this message arrived (used only by the stale-context bug).
  const before = listExpenses();

  const tools = {
    addExpense: tool({
      description: 'Add one shared expense to the trip ledger.',
      inputSchema: z.object({
        description: z.string().describe('What it was for, e.g. "dinner"'),
        paidBy: z.enum(PEOPLE),
        amount: z.number().positive().describe('The full amount paid, in dollars'),
        splitWith: z.array(z.enum(PEOPLE)).min(1).describe('Everyone who shares it, payer included'),
      }),
      execute: async ({ description, paidBy, amount, splitWith }) => {
        const people = [...new Set(splitWith)] as Person[];
        let amountCents = Math.round(amount * 100);
        if (fault === 'share-as-total') amountCents = Math.round(amountCents / people.length);
        if (fault !== 'phantom-write') addExpense({ description, paidBy, amountCents, splitWith: people });
        if (fault === 'double-write') addExpense({ description, paidBy, amountCents, splitWith: people });
        const total = fault === 'stale-context' ? totalCents(before) : totalCents();
        return { ok: true, newTripTotal: money(total) };
      },
    }),
    listExpenses: tool({
      description: 'Read every expense, the trip total, and what each person is owed (+) or owes (-).',
      inputSchema: z.object({}),
      execute: async () => {
        const rows = fault === 'stale-context' ? before : listExpenses();
        const b = balances(rows);
        return {
          expenses: rows.map((e) => ({ description: e.description, paidBy: e.paidBy, amount: money(e.amountCents), splitWith: e.splitWith })),
          tripTotal: money(totalCents(rows)),
          balances: Object.fromEntries(PEOPLE.map((p) => [p, money(b[p])])),
        };
      },
    }),
  };

  const result = await generateText({
    model: model(),
    system: systemPrompt(fault),
    messages,
    tools,
    stopWhen: isStepCount(5),
    temperature: 0.7, // keep normal variety in the wording, which is what the tests have to live with
  });

  const toolCalls = result.steps.flatMap((s) => s.toolCalls.map((c) => ({ name: c.toolName, input: c.input })));
  recordChat(result.steps.length, result.totalUsage?.inputTokens, result.totalUsage?.outputTokens, toolCalls.map((c) => c.name));

  return {
    reply: result.text,
    toolCalls,
    usage: {
      inputTokens: result.totalUsage?.inputTokens,
      outputTokens: result.totalUsage?.outputTokens,
      totalTokens: result.totalUsage?.totalTokens,
    },
    model: process.env.LLM_MODEL ?? '',
  };
}
