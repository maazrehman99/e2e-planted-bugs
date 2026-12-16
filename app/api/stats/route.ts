import { readStats } from '@/lib/stats';

// The app's own model usage since the last reset.
export async function GET() {
  return Response.json(readStats());
}
