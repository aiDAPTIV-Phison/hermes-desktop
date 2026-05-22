import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown, ChevronRight, Brain } from "lucide-react";
import { useI18n } from "../../components/useI18n";

const REASONING_PREVIEW_MAX = 2400;
/** Within this distance of the bottom we treat the user as "following" the stream. */
const SCROLL_BOTTOM_THRESHOLD_PX = 24;

interface ChatReasoningPanelProps {
  reasoning: string;
  streaming: boolean;
}

export const ChatReasoningPanel = memo(function ChatReasoningPanel({
  reasoning,
  streaming,
}: ChatReasoningPanelProps): React.JSX.Element | null {
  const { t } = useI18n();
  const [open, setOpen] = useState(true);
  const bodyRef = useRef<HTMLPreElement>(null);
  const userScrolledUpRef = useRef(false);

  const trimmed = reasoning.trim();
  const preview = useMemo(() => {
    if (!trimmed) return "";
    return trimmed.length > REASONING_PREVIEW_MAX
      ? `${trimmed.slice(0, REASONING_PREVIEW_MAX)}…`
      : trimmed;
  }, [trimmed]);

  const isNearBottom = useCallback((): boolean => {
    const el = bodyRef.current;
    if (!el) return true;
    return (
      el.scrollHeight - el.scrollTop - el.clientHeight <
      SCROLL_BOTTOM_THRESHOLD_PX
    );
  }, []);

  const scrollBodyToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = bodyRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  useEffect(() => {
    if (!trimmed) {
      userScrolledUpRef.current = false;
    }
  }, [trimmed]);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el || !open || !trimmed) return;
    function handleScroll(): void {
      userScrolledUpRef.current = !isNearBottom();
    }
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, [open, trimmed, isNearBottom]);

  useLayoutEffect(() => {
    if (!trimmed || !open) return;
    if (userScrolledUpRef.current && !isNearBottom()) return;
    scrollBodyToBottom(streaming ? "auto" : "smooth");
  }, [preview, streaming, open, trimmed, scrollBodyToBottom, isNearBottom]);

  const handleToggle = (): void => {
    setOpen((wasOpen) => {
      const next = !wasOpen;
      if (next) {
        userScrolledUpRef.current = false;
      }
      return next;
    });
  };

  if (!trimmed) return null;

  return (
    <div className={`chat-reasoning${streaming ? " chat-reasoning-streaming" : ""}`}>
      <button
        type="button"
        className="chat-reasoning-toggle"
        onClick={handleToggle}
        aria-expanded={open}
      >
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        <Brain size={14} />
        <span>
          {streaming ? t("chat.reasoningStreaming") : t("chat.reasoningTitle")}
        </span>
      </button>
      {open ? (
        <pre ref={bodyRef} className="chat-reasoning-body">
          {preview}
        </pre>
      ) : null}
    </div>
  );
});
