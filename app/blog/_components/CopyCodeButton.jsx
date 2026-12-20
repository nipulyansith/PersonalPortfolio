"use client";

import { useState } from "react";
import { TbCheck, TbCopy } from "react-icons/tb";

export default function CopyCodeButton({ code }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* Clipboard unavailable; the code can still be selected manually. */
    }
  };
  return (
    <button type="button" onClick={copy} className="blog-code-copy">
      {copied ? <TbCheck aria-hidden="true" /> : <TbCopy aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}
