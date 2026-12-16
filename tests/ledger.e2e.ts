import { test } from '@e2e-dev/web';
import { expect } from 'e2e';

// Exact checks only: no model is called, so these run anywhere and never flake.

test.beforeEach(async ({ request }) => {
  await request.post('/api/reset');
});

test('an empty trip shows no expenses and a $0.00 total', async ({ app, screen }) => {
  await app.open('/');
  await expect(screen.getByRole('heading', 'Trip expenses assistant')).toBeVisible();
  await expect(screen.getByText('No expenses yet')).toBeVisible();
  await expect(screen.getByRole('status', 'Trip total')).toHaveText('$0.00');
  await expect(screen.getByRole('list', 'Balances')).toContainText('Ana');
});

test('the Send button waits for a message', async ({ app, screen }) => {
  await app.open('/');
  await expect(screen.getByRole('button', 'Send')).toBeDisabled();
  await screen.getByRole('textbox', 'Message').fill('Ana paid $84 for dinner');
  await expect(screen.getByRole('button', 'Send')).toBeEnabled();
});

test('the ledger API starts empty after a reset', async ({ request }) => {
  const res = await request.get('/api/ledger');
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ expenses: [], total: '$0.00' });
});
