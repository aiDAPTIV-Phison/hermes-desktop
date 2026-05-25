import { useEffect } from "react";
import type { AgentStatusPayload } from "../../../../../shared/agent-stream";
import type { ChatMessage, UsageState } from "../types";

interface UseChatIPCArgs {
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  setHermesSessionId: (id: string) => void;
  setToolProgress: (tool: string | null) => void;
  setIsLoading: (loading: boolean) => void;
  setUsage: React.Dispatch<React.SetStateAction<UsageState | null>>;
  setReasoning: React.Dispatch<React.SetStateAction<string>>;
  setReasoningStreaming: (streaming: boolean) => void;
  setAgentStatus: React.Dispatch<React.SetStateAction<AgentStatusPayload | null>>;
  setThinkingHint: React.Dispatch<React.SetStateAction<string | null>>;
}

/**
 * Registers all chat-related IPC listeners once and tears them down on unmount.
 *
 * Each listener writes through the provided setters; consumers should pass
 * stable `useState`/`useDispatch` setters (React guarantees identity).
 */
function mergeAgentStatus(
  prev: AgentStatusPayload | null,
  next: AgentStatusPayload,
): AgentStatusPayload | null {
  if (next.kind === "ready") {
    return prev?.usage
      ? {
          kind: "ready",
          text: "",
          usage: prev.usage,
          hybrid_tier: prev.hybrid_tier,
          hybrid_escalated: prev.hybrid_escalated,
          model: prev.model,
        }
      : null;
  }
  if (next.kind === "usage" && next.usage) {
    return {
      kind: "usage",
      text: next.text,
      usage: next.usage,
      hybrid_tier: prev?.hybrid_tier,
      hybrid_escalated: prev?.hybrid_escalated,
      model: next.model ?? prev?.model ?? next.usage?.model,
    };
  }
  const tierNorm = (next.hybrid_tier ?? "").trim().toLowerCase();
  if (next.kind === "compressing" || tierNorm === "compressing") {
    return {
      kind: "compressing",
      text: next.text?.trim() || prev?.text || "",
      hybrid_tier: "compressing",
      hybrid_escalated: false,
      model: next.model ?? prev?.model,
      usage: prev?.usage,
    };
  }
  if (next.kind === "compressed") {
    return {
      kind: "compressed",
      text: next.text?.trim() || prev?.text || "",
      hybrid_tier: prev?.hybrid_tier,
      hybrid_escalated: prev?.hybrid_escalated,
      model: prev?.model,
      usage: prev?.usage,
    };
  }
  if (next.kind === "hybrid" || next.hybrid_tier) {
    return {
      ...next,
      usage: next.usage ?? prev?.usage,
      model: next.model ?? prev?.model,
    };
  }
  return next;
}

export function useChatIPC({
  setMessages,
  setHermesSessionId,
  setToolProgress,
  setIsLoading,
  setUsage,
  setReasoning,
  setReasoningStreaming,
  setAgentStatus,
  setThinkingHint,
}: UseChatIPCArgs): void {
  useEffect(() => {
    const cleanupChunk = window.hermesAPI.onChatChunk((chunk) => {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === "agent") {
          return [
            ...prev.slice(0, -1),
            { ...last, content: last.content + chunk },
          ];
        }
        // Skip empty initial chunks so we don't create an empty bubble
        if (!chunk || !chunk.trim()) return prev;
        return [
          ...prev,
          { id: `agent-${Date.now()}`, role: "agent", content: chunk },
        ];
      });
    });

    const cleanupDone = window.hermesAPI.onChatDone((sessionId) => {
      if (sessionId) setHermesSessionId(sessionId);
      setToolProgress(null);
      setIsLoading(false);
      setReasoningStreaming(false);
      setThinkingHint(null);
      setAgentStatus((prev) => {
        if (!prev) return null;
        if (prev.usage) {
          return {
            kind: "ready",
            text: "",
            usage: prev.usage,
            hybrid_tier: prev.hybrid_tier,
            hybrid_escalated: prev.hybrid_escalated,
            model: prev.model ?? prev.usage?.model,
          };
        }
        if (prev.hybrid_tier || prev.model) {
          return {
            kind: "ready",
            text: "",
            hybrid_tier: prev.hybrid_tier,
            hybrid_escalated: prev.hybrid_escalated,
            model: prev.model,
          };
        }
        return null;
      });
    });

    const cleanupError = window.hermesAPI.onChatError((error) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: "agent",
          content: `Error: ${error}`,
        },
      ]);
      setToolProgress(null);
      setIsLoading(false);
    });

    const cleanupToolProgress = window.hermesAPI.onChatToolProgress((tool) => {
      setToolProgress(tool);
    });

    const cleanupUsage = window.hermesAPI.onChatUsage((u) => {
      setUsage((prev) => ({
        promptTokens: (prev?.promptTokens || 0) + u.promptTokens,
        completionTokens: (prev?.completionTokens || 0) + u.completionTokens,
        totalTokens: (prev?.totalTokens || 0) + u.totalTokens,
        cost: u.cost != null ? (prev?.cost || 0) + u.cost : prev?.cost,
      }));
    });

    const cleanupReasoning = window.hermesAPI.onChatReasoningDelta((text) => {
      setReasoningStreaming(true);
      setReasoning((prev) => prev + text);
    });

    const cleanupThinking = window.hermesAPI.onChatThinkingDelta((text) => {
      setThinkingHint(text.trim() || null);
    });

    const cleanupAgentStatus = window.hermesAPI.onChatAgentStatus((status) => {
      setAgentStatus((prev) => mergeAgentStatus(prev, status));
      const tierNorm = (status.hybrid_tier ?? "").trim().toLowerCase();
      const compressing =
        status.kind === "compressing" || tierNorm === "compressing";
      if (compressing) {
        const progress = (status.text ?? "")
          .replace(/^⠋\s*/, "")
          .trim();
        if (progress) setToolProgress(progress);
        setThinkingHint(null);
      } else if (status.kind === "hybrid") {
        setThinkingHint(null);
      } else if (status.kind === "ready") {
        setToolProgress(null);
      }
    });

    return () => {
      cleanupChunk();
      cleanupDone();
      cleanupError();
      cleanupToolProgress();
      cleanupUsage();
      cleanupReasoning();
      cleanupThinking();
      cleanupAgentStatus();
    };
  }, [
    setMessages,
    setHermesSessionId,
    setToolProgress,
    setIsLoading,
    setUsage,
    setReasoning,
    setReasoningStreaming,
    setAgentStatus,
    setThinkingHint,
  ]);
}
