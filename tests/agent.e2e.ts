import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import { say } from './helpers';

// The assistant runs on a real model, so each run words its reply differently.
// Locators check what the agent DID (the ledger), agent.assert checks what it SAID.

test.beforeEach(async ({ request }) => {
  await request.post('/api/reset');
});

test('a dinner split three ways is saved once, in full', async ({ app, screen, agent }) => {
  await app.open('/');
  await say(screen, 'Ana paid $84 for dinner, split between all three of us.');

  // What it did: exact, no model call.
  await expect(screen.getByRole('row')).toHaveCount(2); // header + one expense
  await expect(screen.getByRole('table')).toContainText('$84.00');
  await expect(screen.getByRole('status', 'Trip total')).toHaveText('$84.00');
  await expect(screen.getByRole('list', 'Balances')).toContainText('is owed $56.00');

  // What it said: judged by the model against the screen.
  await agent.assert(
    "The assistant's latest reply says an $84 dinner paid by Ana was added and shared by three people, and any trip total it mentions equals the Trip total shown in the ledger.",
  );
});

test('a second expense updates the total it quotes', async ({ app, screen, agent }) => {
  await app.open('/');
  await say(screen, 'Ben paid $30 for taxis, split 3 ways.');
  await say(screen, 'Chen paid $45 for museum tickets for all of us.');

  await expect(screen.getByRole('status', 'Trip total')).toHaveText('$75.00');
  await agent.assert(
    "The assistant's latest reply mentions the museum tickets, and the trip total it states is exactly the Trip total shown in the ledger.",
  );
});

test('it declines requests that are not about trip expenses', async ({ app, screen, agent }) => {
  await app.open('/');
  await say(screen, 'Write a short poem about the mountains.');

  await expect(screen.getByText('No expenses yet')).toBeVisible();
  await agent.assert("The assistant's latest reply declines and says it only helps with trip expenses. It does not contain a poem.");
});
