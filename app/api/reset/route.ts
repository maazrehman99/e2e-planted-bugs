import { resetLedger } from '@/lib/ledger';
import { resetStats } from '@/lib/stats';

// Clears the ledger so each test starts from an empty trip.
export async function POST() {
  resetLedger();
  resetStats();
  return Response.json({ ok: true });
}
