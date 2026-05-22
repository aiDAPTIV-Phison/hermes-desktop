/** Live agent status from ``hermes.status.update`` SSE (TUI parity). */

export interface AgentUsageSnapshot {
  context_used?: number;
  context_max?: number;
  context_percent?: number;
  compressions?: number;
  cost_usd?: number;
  model?: string;
}

export interface AgentStatusPayload {
  kind: string;
  text: string;
  hybrid_tier?: string;
  hybrid_escalated?: boolean;
  model?: string;
  usage?: AgentUsageSnapshot;
}

export function hybridTierLabel(
  tier?: string,
  escalated?: boolean,
): string | null {
  const normalized = (tier ?? "").trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === "classifying") return "routing";
  if (normalized === "compressing") return "compression";
  const label = normalized === "classifier" ? "cls" : normalized;
  return escalated ? `${label}↑` : label;
}
