import { memo } from "react";
import { useI18n } from "../../components/useI18n";
import {
  hybridTierLabel,
  type AgentStatusPayload,
} from "../../../../shared/agent-stream";

interface ChatAgentStatusProps {
  status: AgentStatusPayload | null;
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

export function isAgentCompressing(
  status: AgentStatusPayload | null,
): boolean {
  if (!status) return false;
  if (status.kind === "compressing") return true;
  return (status.hybrid_tier ?? "").trim().toLowerCase() === "compressing";
}

/** Human-readable in-flight compression line from SSE status.text */
export function getCompressionProgressText(
  status: AgentStatusPayload | null,
): string | null {
  if (!isAgentCompressing(status)) return null;
  const raw = status?.text?.trim();
  if (!raw) return null;
  return raw.replace(/^⠋\s*/, "").trim() || null;
}

export function hasAgentStatusContent(
  status: AgentStatusPayload | null,
): boolean {
  if (!status) return false;
  if (isAgentCompressing(status)) return true;
  const tier = status.hybrid_tier?.trim();
  const model = status.model?.trim();
  const contextLabel = status.usage ? formatContext(status.usage) : null;
  const compressions = status.usage?.compressions;
  return Boolean(
    tier ||
      model ||
      contextLabel ||
      (typeof compressions === "number" && compressions > 0),
  );
}

function formatTierDisplay(tier?: string, escalated?: boolean): string | null {
  const normalized = (tier ?? "").trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === "compressing") return "COMPRESSION";
  if (normalized === "edge") return "EDGE";
  if (normalized === "cloud") return "CLOUD";
  const fallback = hybridTierLabel(tier, escalated);
  return fallback ? fallback.toUpperCase() : normalized.toUpperCase();
}

function routingTierClass(tier?: string): string {
  const normalized = (tier ?? "").trim().toLowerCase();
  if (normalized === "compressing") return "routing-tier--compressing";
  if (normalized === "edge") return "routing-tier--edge";
  if (normalized === "cloud") return "routing-tier--cloud";
  return "routing-tier--neutral";
}

export const ChatAgentStatus = memo(function ChatAgentStatus({
  status,
}: ChatAgentStatusProps): React.JSX.Element | null {
  const { t } = useI18n();

  if (!hasAgentStatusContent(status)) {
    return null;
  }

  const tier = status?.hybrid_tier;
  const tierLabel = formatTierDisplay(tier, status?.hybrid_escalated);
  const tierClass = routingTierClass(tier);
  const modelName =
    status?.model?.trim() || status?.usage?.model?.trim() || null;
  const contextLabel = status?.usage ? formatContext(status.usage) : null;
  const compressions = status?.usage?.compressions;

  return (
    <div className="chat-routing-banner fade-in" role="status" aria-live="polite">
      <div className="chat-routing-info">
        {tierLabel ? (
          <span className={`routing-tier ${tierClass}`}>{tierLabel}</span>
        ) : null}
        {modelName ? (
          <span className="routing-model" title={modelName}>
            {modelName}
          </span>
        ) : null}
        {contextLabel ? (
          <span className="routing-usage" title={t("chat.contextUsage")}>
            {contextLabel}
          </span>
        ) : null}
        {typeof compressions === "number" && compressions > 0 ? (
          <span className="routing-usage">
            {t("chat.compressionCount", { count: compressions })}
          </span>
        ) : null}
      </div>
    </div>
  );
});
