"use client";

import React, { useEffect, useState } from "react";
import { Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { onSaveStatus, SaveStatus } from "@/lib/db";

/** Small badge in the admin panel that shows when changes are being saved to the live website. */
export default function SaveStatusPill() {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const off = onSaveStatus((s) => {
      setStatus(s);
      setVisible(true);
      if (hideTimer) clearTimeout(hideTimer);
      if (s === "saved") hideTimer = setTimeout(() => setVisible(false), 3500);
    });
    return () => {
      off();
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);

  if (!visible || status === "idle") return null;

  const style =
    status === "saving"
      ? "bg-white text-brand-charcoal border-slate-200"
      : status === "saved"
      ? "bg-green-50 text-green-700 border-green-200"
      : "bg-red-50 text-red-600 border-red-200";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-4 left-4 z-[60] px-4 py-2.5 rounded-full border shadow-lg text-[11px] font-bold flex items-center gap-2 ${style}`}
    >
      {status === "saving" && (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving changes…
        </>
      )}
      {status === "saved" && (
        <>
          <CheckCircle2 className="w-3.5 h-3.5" /> Saved — live on your website
        </>
      )}
      {status === "error" && (
        <>
          <AlertTriangle className="w-3.5 h-3.5" /> Last change was not saved
        </>
      )}
    </div>
  );
}
