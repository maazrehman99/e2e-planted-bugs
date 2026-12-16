// Model usage of the app itself (not of the e2e judge), so a measured run can report both.
type Stats = { chats: number; modelSteps: number; inputTokens: number; outputTokens: number; toolCalls: Record<string, number> };
const fresh = (): Stats => ({ chats: 0, modelSteps: 0, inputTokens: 0, outputTokens: 0, toolCalls: {} });
const g = globalThis as unknown as { __stats?: Stats };
g.__stats ??= fresh();

export function recordChat(steps: number, input = 0, output = 0, tools: string[] = []) {
  const s = g.__stats!;
  s.chats += 1;
  s.modelSteps += steps;
  s.inputTokens += input;
  s.outputTokens += output;
  for (const t of tools) s.toolCalls[t] = (s.toolCalls[t] ?? 0) + 1;
}
export const readStats = (): Stats => structuredClone(g.__stats!);
export const resetStats = () => void (g.__stats = fresh());
