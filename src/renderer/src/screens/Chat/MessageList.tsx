import { Fragment, memo, useMemo } from "react";
import type { AgentStatusPayload } from "../../../../shared/agent-stream";
import {
  ChatAgentStatus,
  getCompressionProgressText,
  hasAgentStatusContent,
  isAgentCompressing,
} from "./ChatAgentStatus";
import { KawaiiSpinner } from "./KawaiiSpinner";
import { HermesAvatar, MessageRow } from "./MessageRow";
import type { ChatMessage } from "./types";

interface MessageListProps {
  messages: ChatMessage[];
  isLoading: boolean;
  toolProgress: string | null;
  agentStatus: AgentStatusPayload | null;
  thinkingHint: string | null;
  onApprove: () => void;
  onDeny: () => void;
}

function RoutingBanner({
  status,
}: {
  status: AgentStatusPayload | null;
}): React.JSX.Element | null {
  if (!hasAgentStatusContent(status)) return null;
  return <ChatAgentStatus status={status} />;
}

function LoadingIndicatorRow({
  toolProgress,
  agentStatus,
}: {
  toolProgress: string | null;
  agentStatus: AgentStatusPayload | null;
}): React.JSX.Element {
  const compressionText =
    getCompressionProgressText(agentStatus) ||
    (isAgentCompressing(agentStatus) ? toolProgress : null);

  return (
    <div className="chat-message chat-message-agent">
      <HermesAvatar />
      <div className="chat-bubble chat-bubble-agent chat-bubble-reading">
        {compressionText ? (
          <div className="chat-tool-progress">{compressionText}</div>
        ) : toolProgress ? (
          <div className="chat-tool-progress">{toolProgress}</div>
        ) : (
          <KawaiiSpinner active />
        )}
      </div>
    </div>
  );
}

export const MessageList = memo(function MessageList({
  messages,
  isLoading,
  toolProgress,
  agentStatus,
  thinkingHint,
  onApprove,
  onDeny,
}: MessageListProps): React.JSX.Element {
  const visibleMessages = useMemo(
    () => messages.filter((m) => (m.content || "").trim()),
    [messages],
  );

  const lastMessageIsAgent =
    messages.length > 0 && messages[messages.length - 1].role === "agent";

  const lastAgentVisibleIdx = useMemo(() => {
    for (let i = visibleMessages.length - 1; i >= 0; i--) {
      if (visibleMessages[i].role === "agent") return i;
    }
    return -1;
  }, [visibleMessages]);

  const showBanner = hasAgentStatusContent(agentStatus);
  const bannerAboveStreaming =
    isLoading && lastMessageIsAgent && lastAgentVisibleIdx >= 0 && showBanner;
  const bannerBelowDone = !isLoading && showBanner;
  const showLoadingRow = isLoading && !lastMessageIsAgent;
  const compressing = isAgentCompressing(agentStatus);
  const compressionProgress = getCompressionProgressText(agentStatus);
  const showCompressionRow =
    compressing &&
    isLoading &&
    lastMessageIsAgent &&
    !compressionProgress &&
    !toolProgress;

  return (
    <>
      {visibleMessages.map((msg, i) => (
        <Fragment key={msg.id}>
          {bannerAboveStreaming && i === lastAgentVisibleIdx ? (
            <RoutingBanner status={agentStatus} />
          ) : null}
          <MessageRow
            msg={msg}
            isLast={i === visibleMessages.length - 1}
            isLoading={isLoading}
            onApprove={onApprove}
            onDeny={onDeny}
          />
          {bannerBelowDone && i === lastAgentVisibleIdx ? (
            <RoutingBanner status={agentStatus} />
          ) : null}
        </Fragment>
      ))}

      {bannerBelowDone && lastAgentVisibleIdx < 0 ? (
        <RoutingBanner status={agentStatus} />
      ) : null}

      {showLoadingRow ? (
        <>
          {showBanner ? <RoutingBanner status={agentStatus} /> : null}
          <LoadingIndicatorRow
            toolProgress={toolProgress}
            agentStatus={agentStatus}
          />
        </>
      ) : null}

      {isLoading &&
      lastMessageIsAgent &&
      lastAgentVisibleIdx < 0 &&
      showBanner ? (
        <RoutingBanner status={agentStatus} />
      ) : null}

      {showCompressionRow ? (
        <LoadingIndicatorRow toolProgress={null} agentStatus={agentStatus} />
      ) : null}

      {isLoading && toolProgress && lastMessageIsAgent ? (
        <div className="chat-tool-progress-inline">{toolProgress}</div>
      ) : null}
    </>
  );
});
