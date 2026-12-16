import { useEffect, useRef, useState } from "ardo/react";

import * as kit from "~/components/story/kit.css";
import * as css from "~/components/proof/proof.css";

type CopyState = "copied" | "failed" | null;

async function writeCommand(command: string) {
  try {
    const clipboard = navigator.clipboard;
    if (clipboard) {
      await clipboard.writeText(command);
      return;
    }
  } catch {
    // Clipboard permission is optional; continue with the browser fallback.
  }

  const activeElement =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const textarea = document.createElement("textarea");
  textarea.value = command;
  textarea.readOnly = true;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } finally {
    textarea.remove();
    activeElement?.focus();
  }

  if (!copied) throw new Error("The browser did not copy the command");
}

export function CopyCommand({
  command,
  label,
  className = "",
}: {
  command: string;
  label: string;
  className?: string;
}) {
  const commandRef = useRef<HTMLElement>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activationRef = useRef(0);
  const [copyState, setCopyState] = useState<CopyState>(null);

  useEffect(
    () => () => {
      activationRef.current += 1;
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    },
    [],
  );

  function showCopyState(activation: number, state: Exclude<CopyState, null>) {
    if (activation !== activationRef.current) return;
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    setCopyState(state);
    resetTimerRef.current = setTimeout(() => {
      if (activation !== activationRef.current) return;
      setCopyState(null);
      resetTimerRef.current = null;
    }, 1500);
  }

  function selectCommand() {
    if (!commandRef.current) return;
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(commandRef.current);
    selection?.removeAllRanges();
    selection?.addRange(range);
  }

  return (
    <div className={className ? `${css.copy} ${className}` : css.copy}>
      <p className={css.copyLabel}>{label}</p>
      <div className={css.copyRow}>
        <code ref={commandRef} className={css.copyCode}>
          {command}
        </code>
        <button
          type="button"
          data-analytics-event="code_copy"
          data-analytics-id={`command-${label.toLowerCase().replace(/[^a-z0-9]+/gu, "-")}`}
          className={css.copyButton}
          aria-label={`Copy command: ${command}`}
          onClick={async () => {
            const activation = ++activationRef.current;
            try {
              await writeCommand(command);
              showCopyState(activation, "copied");
            } catch {
              if (activation !== activationRef.current) return;
              selectCommand();
              showCopyState(activation, "failed");
            }
          }}
        >
          {copyState === "copied" ? "copied" : copyState === "failed" ? "selected" : "copy"}
        </button>
      </div>
      <span className={kit.hiddenText} role="status" aria-live="polite">
        {copyState === "copied"
          ? `Copied ${command}`
          : copyState === "failed"
            ? `Copy unavailable. Selected ${command} for manual copy.`
            : ""}
      </span>
    </div>
  );
}
