/**
 * Extracted SSE parsing logic — testable without Electron or HTTP.
 */

import type { AgentStatusPayload } from "../shared/agent-stream";

export interface ParsedUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cost?: number;
  rateLimitRemaining?: number;
  rateLimitReset?: number;
}

export interface SseCallbacks {
  onChunk: (text: string) => void;
  onToolProgress?: (tool: string) => void;
  onReasoningDelta?: (text: string) => void;
  onThinkingDelta?: (text: string) => void;
  onAgentStatus?: (status: AgentStatusPayload) => void;
  onUsage?: (usage: ParsedUsage) => void;
  onError?: (message: string) => void;
  onDone?: () => void;
}

/** Tool progress pattern: `emoji tool_name` or `emoji description` */
const toolProgressRe = /^`([^\s`]+)\s+([^`]+)`$/;

function parseStatusPayload(raw: unknown): AgentStatusPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const kind = typeof p.kind === "string" ? p.kind : "status";
  const text = typeof p.text === "string" ? p.text : "";
  const status: AgentStatusPayload = { kind, text };
  if (typeof p.hybrid_tier === "string") status.hybrid_tier = p.hybrid_tier;
  if (typeof p.hybrid_escalated === "boolean") {
    status.hybrid_escalated = p.hybrid_escalated;
  }
  if (typeof p.model === "string") status.model = p.model;
  if (p.usage && typeof p.usage === "object") {
    status.usage = p.usage as AgentStatusPayload["usage"];
  }
  return status;
}

/**
 * Process a custom SSE event (e.g. hermes.tool.progress).
 * Returns true if the event was handled.
 */
export function processCustomEvent(
  eventType: string,
  data: string,
  cb: Pick<
    SseCallbacks,
    "onToolProgress" | "onReasoningDelta" | "onThinkingDelta" | "onAgentStatus"
  >,
): boolean {
  if (eventType === "hermes.tool.progress" && cb.onToolProgress) {
    try {
      const payload = JSON.parse(data);
      const label = payload.label || payload.tool || "";
      const emoji = payload.emoji || "";
      cb.onToolProgress(emoji ? `${emoji} ${label}` : label);
      return true;
    } catch {
      /* malformed — skip */
    }
  }

  if (eventType === "hermes.reasoning.delta" && cb.onReasoningDelta) {
    try {
      const payload = JSON.parse(data);
      const text = payload?.text;
      if (typeof text === "string" && text) {
        cb.onReasoningDelta(text);
        return true;
      }
    } catch {
      /* malformed — skip */
    }
  }

  if (eventType === "hermes.thinking.delta" && cb.onThinkingDelta) {
    try {
      const payload = JSON.parse(data);
      const text = payload?.text;
      if (typeof text === "string" && text) {
        cb.onThinkingDelta(text);
        return true;
      }
    } catch {
      /* malformed — skip */
    }
  }

  if (eventType === "hermes.status.update" && cb.onAgentStatus) {
    try {
      const payload = parseStatusPayload(JSON.parse(data));
      if (payload) {
        cb.onAgentStatus(payload);
        return true;
      }
    } catch {
      /* malformed — skip */
    }
  }

  return false;
}

export interface SseDataResult {
  done: boolean;
  hasContent: boolean;
  error?: string;
}

/**
 * Process a single SSE data payload (after `data: ` prefix is stripped).
 * Returns parsing result.
 */
export function processSseData(
  data: string,
  cb: SseCallbacks,
  state: { hasContent: boolean; lastError: string },
): SseDataResult {
  if (data === "[DONE]") {
    if (state.hasContent) {
      cb.onDone?.();
    }
    return { done: true, hasContent: state.hasContent, error: state.lastError };
  }

  try {
    const parsed = JSON.parse(data);

    // Capture error responses forwarded through SSE
    if (parsed.error) {
      state.lastError = parsed.error.message || JSON.stringify(parsed.error);
      return { done: false, hasContent: state.hasContent };
    }

    const delta = parsed.choices?.[0]?.delta;

    // Extract usage from final chunk
    if (parsed.usage && cb.onUsage) {
      cb.onUsage({
        promptTokens: parsed.usage.prompt_tokens || 0,
        completionTokens: parsed.usage.completion_tokens || 0,
        totalTokens: parsed.usage.total_tokens || 0,
        cost: parsed.usage.cost,
        rateLimitRemaining: parsed.usage.rate_limit_remaining,
        rateLimitReset: parsed.usage.rate_limit_reset,
      });
    }

    if (delta?.content) {
      const content = delta.content.trim();
      // Legacy: Detect tool progress lines injected into content
      const match = toolProgressRe.exec(content);
      if (match && cb.onToolProgress) {
        cb.onToolProgress(`${match[1]} ${match[2]}`);
      } else {
        state.hasContent = true;
        cb.onChunk(delta.content);
      }
    }
  } catch {
    /* malformed chunk — skip */
  }

  return { done: false, hasContent: state.hasContent };
}

/**
 * Parse a full SSE block (may contain `event:` and `data:` lines).
 * Returns { eventType, data } or null if no data line found.
 */
export function parseSseBlock(
  block: string,
): { eventType: string; data: string } | null {
  let eventType = "";
  let dataLine = "";
  for (const line of block.split("\n")) {
    if (line.startsWith("event: ")) {
      eventType = line.slice(7).trim();
    } else if (line.startsWith("data: ")) {
      dataLine = line.slice(6);
    }
  }
  if (!dataLine) return null;
  return { eventType, data: dataLine };
}
