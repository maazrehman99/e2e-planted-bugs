import { existsSync } from 'node:fs';
import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';

// e2e doesn't read .env files by itself.
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

// The agent that drives and judges the app. By default it uses the same OpenAI-compatible endpoint as the app,
// with its own model if E2E_LLM_MODEL is set. Tests with no agent steps need no model at all.
const baseURL = process.env.E2E_LLM_BASE_URL ?? process.env.LLM_BASE_URL;
const modelId = process.env.E2E_LLM_MODEL ?? process.env.LLM_MODEL;
const agentModel =
  baseURL && modelId
    ? createOpenAICompatible({ name: 'judge', baseURL, apiKey: process.env.E2E_LLM_API_KEY ?? process.env.LLM_API_KEY, supportsStructuredOutputs: true }).chatModel(modelId)
    : undefined;

export default {
  targets: [
    {
      engine: web(),
      app: {
        url: process.env.APP_URL ?? 'http://localhost:3000',
        command: {
          executable: 'npx',
          args: ['next', 'dev', '-p', '3000'],
          env: { ALLOW_FAULTS: '1' },
          inheritEnv: ['LLM_*'],
          reuseExisting: true,
          log: '.e2e/logs/app.log',
        },
      },
    },
  ],
  ...(agentModel ? { agents: { default: { model: agentModel } } } : {}),
  // measure/ holds the bug-catching benchmark; its tests skip themselves unless scripts/measure.mjs runs them.
  tests: ['tests/**/*.e2e.ts', 'measure/**/*.e2e.ts'],
  workers: 1, // the ledger is shared server state, so tests run one at a time
} satisfies E2EConfig;
