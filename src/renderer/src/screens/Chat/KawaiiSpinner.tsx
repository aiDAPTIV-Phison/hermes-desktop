import { memo, useEffect, useState } from "react";

/** Mirrors agent/display.py KawaiiSpinner defaults (desktop-local cycle). */
const WAITING_FACES = [
  "(｡◕‿◕｡)",
  "(◕‿◕✿)",
  "٩(◕‿◕｡)۶",
  "(✿◠‿◠)",
  "( ˘▽˘)っ",
  "♪(´ε` )",
  "(◕ᴗ◕✿)",
  "ヾ(＾∇＾)",
  "(≧◡≦)",
  "(★ω★)",
] as const;

const THINKING_VERBS = [
  "pondering",
  "contemplating",
  "musing",
  "cogitating",
  "deliberating",
  "processing",
  "reasoning",
  "analyzing",
  "computing",
  "synthesizing",
] as const;

const TICK_MS = 1000;

interface KawaiiSpinnerProps {
  active: boolean;
}

export const KawaiiSpinner = memo(function KawaiiSpinner({
  active,
}: KawaiiSpinnerProps): React.JSX.Element | null {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setFrame((f) => f + 1);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (!active) setFrame(0);
  }, [active]);

  if (!active) return null;

  const face = WAITING_FACES[frame % WAITING_FACES.length];
  const verb = THINKING_VERBS[frame % THINKING_VERBS.length];

  return (
    <span className="chat-kawaii-spinner" aria-hidden>
      {face} {verb}…
    </span>
  );
});
