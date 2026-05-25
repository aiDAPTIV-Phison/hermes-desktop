import { memo, useEffect, useState } from "react";
import { Loader2, Check } from "lucide-react";
import { useI18n } from "../../components/useI18n";
import type { AgentStatusPayload } from "../../../../shared/agent-stream";
import { getCompressionProgressText, isAgentCompressing } from "./ChatAgentStatus";

const COMPLETE_TOAST_MS = 5000;

interface ChatCompactionIndicatorProps {
  agentStatus: AgentStatusPayload | null;
}

export const ChatCompactionIndicator = memo(function ChatCompactionIndicator({
  agentStatus,
}: ChatCompactionIndicatorProps): React.JSX.Element | null {
  const { t } = useI18n();
  const [completedAt, setCompletedAt] = useState<number | null>(null);
  const compressing = isAgentCompressing(agentStatus);
  const progressText = getCompressionProgressText(agentStatus);

  useEffect(() => {
    if (agentStatus?.kind === "compressed") {
      setCompletedAt(Date.now());
      return;
    }
    if (compressing) {
      setCompletedAt(null);
    }
  }, [agentStatus?.kind, compressing]);

  useEffect(() => {
    if (!completedAt) return;
    const id = window.setTimeout(() => setCompletedAt(null), COMPLETE_TOAST_MS);
    return () => window.clearTimeout(id);
  }, [completedAt]);

  if (compressing) {
    return (
      <div
        className="chat-compaction-indicator chat-compaction-indicator--active"
        role="status"
        aria-live="polite"
      >
        <Loader2 size={14} className="chat-compaction-spinner" aria-hidden />
        <span>
          {progressText || t("chat.compactionActive")}
        </span>
      </div>
    );
  }

  if (completedAt && Date.now() - completedAt < COMPLETE_TOAST_MS) {
    const headline =
      agentStatus?.text?.replace(/^✓\s*/, "").trim() ||
      t("chat.compactionComplete");
    return (
      <div
        className="chat-compaction-indicator chat-compaction-indicator--complete"
        role="status"
        aria-live="polite"
      >
        <Check size={14} aria-hidden />
        <span>{headline}</span>
      </div>
    );
  }

  return null;
});
