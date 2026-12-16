import { expect, type Screen } from 'e2e';

// Type a message, send it, and wait until the assistant's reply is on screen.
// Exact steps: the chat UI is fixed, only the reply text changes from run to run.
export async function say(screen: Screen, text: string) {
  const replies = screen.getByRole('listitem', 'Assistant');
  const before = await replies.count();
  await screen.getByRole('textbox', 'Message').fill(text);
  await screen.getByRole('button', 'Send').tap();
  await expect(replies).toHaveCount(before + 1, { timeout: 60_000 });
}
