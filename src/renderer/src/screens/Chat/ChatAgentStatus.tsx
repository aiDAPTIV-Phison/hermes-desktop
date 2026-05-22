import { memo } from "react";
import { useI18n } from "../../components/useI18n";
import {
  hybridTierLabel,
  type AgentStatusPayload,
} from "../../../../shared/agent-stream";

interface ChatAgentStatusProps {
  status: AgentStatusPayload | null;
  thinkingHint: string | null;
}

function formatContext(usage: AgentStatusPayload["usage"]): string | null {
  if (!usage?.context_max) return null;
  const used = usage.context_used ?? 0;
  const max = usage.context_max;
  const pct = usage.context_percent;
  const usedK =
    used >= 1000 ? `${(used / 1000).toFixed(1)}k` : String(used);
  const maxK =
    max >= 1000 ? `${(max / 1000).toFixed(1)}k` : String(max);
  const pctStr = pct != null ? ` · ${pct}%` : "";
  return `${usedK}/${maxK}${pctStr}`;
}

export const ChatAgentStatus = memo(function ChatAgentStatus({
  status,
  thinkingHint,
}: ChatAgentStatusProps): React.JSX.Element | null {
  const { t } = useI18n();

  const tier = status?.hybrid_tier;
  const badge = hybridTierLabel(tier, status?.hybrid_escalated);
  const contextLabel = status?.usage ? formatContext(status.usage) : null;
  const compressions = status?.usage?.compressions;
  const statusText =
    (status?.text && status.kind !== "usage" ? status.text : "") ||
    thinkingHint ||
    "";

  if (!badge && !statusText && !contextLabel) {
    return null;
  }

  const tierClass = tier
    ? `chat-agent-status-tier chat-agent-status-tier-${tier.replace(/[^a-z0-9_-]/g, "")}`
    : "";

  return (
    <div className="chat-agent-status" role="status" aria-live="polite">
      {statusText ? (
        <span className="chat-agent-status-text" title={statusText}>
          {statusText}
        </span>
      ) : null}
      {badge ? (
        <span className={`chat-agent-status-badge ${tierClass}`}>{badge}</span>
      ) : null}
      {contextLabel ? (
        <span className="chat-agent-status-context" title={t("chat.contextUsage")}>
          {contextLabel}
        </span>
      ) : null}
      {typeof compressions === "number" && compressions > 0 ? (
        <span className="chat-agent-status-compressions">
          {t("chat.compressionCount", { count: compressions })}
        </span>
      ) : null}
    </div>
  );
});
