// Planted bugs. Each one is a realistic mistake in the app's own code, not in the model,
// so the same model answers in every case and only the code around it is wrong.
// They are off unless the server runs with ALLOW_FAULTS=1, and a test picks one with ?fault=<id>.

export const FAULTS = {
  // The add tool reports success but never writes. The model then says "added" with confidence.
  'phantom-write': 'addExpense returns success without saving',
  // The tool stores the per-person share as the full amount ($28 instead of $84).
  'share-as-total': 'addExpense saves the share instead of the full amount',
  // A retry bug: every expense is saved twice.
  'double-write': 'addExpense saves each expense twice',
  // The context builder gives the model the ledger from before this message, so totals it quotes are stale.
  'stale-context': 'the model sees the ledger as it was before the last expense',
  // A prompt edit dropped the scope rule, so the assistant answers anything.
  'no-scope-rule': 'the system prompt lost its "only trip expenses" rule',
} as const;

export type FaultId = keyof typeof FAULTS;

export function activeFault(requested: unknown): FaultId | null {
  if (process.env.ALLOW_FAULTS !== '1') return null;
  return typeof requested === 'string' && requested in FAULTS ? (requested as FaultId) : null;
}
