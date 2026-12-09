"use client";

import React, { useRef, useState } from "react";
import { UploadCloud, Loader2, Trash2, RefreshCw } from "lucide-react";
import { uploadFile } from "@/lib/upload";

type Props = {
  label: string;
  kind: "image" | "video";
  value: string;
  onChange: (url: string) => void;
  /** Lets the parent block "Save" while a file is still uploading. */
  onBusyChange?: (busy: boolean) => void;
  hint?: string;
  previewClassName?: string;
};

/**
 * Upload a photo or video from the computer. Shows a preview, an "uploading" state,
 * and buttons to replace or remove the file. Returns the file's permanent URL.
 */
export default function MediaUpload({ label, kind, value, onChange, onBusyChange, hint, previewClassName }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const setBusyBoth = (b: boolean) => {
    setBusy(b);
    onBusyChange?.(b);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    const looksRight = kind === "image" ? file.type.startsWith("image/") : file.type.startsWith("video/");
    if (!looksRight) {
      setError(kind === "image" ? "Please choose a photo (JPG, PNG, WEBP)." : "Please choose a video (MP4, WEBM, MOV).");
      return;
    }
    setBusyBoth(true);
    try {
      const url = await uploadFile(file);
      onChange(url);
    } catch (e: any) {
      setError(e?.message || "Upload failed. Please try again.");
    } finally {
      setBusyBoth(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="text-[9px] font-bold uppercase text-brand-gray block">{label}</label>
      <div className="flex items-center gap-3">
        <div
          className={`relative shrink-0 rounded-xl overflow-hidden border bg-slate-100 flex items-center justify-center ${previewClassName || "w-16 h-16"}`}
        >
          {busy ? (
            <Loader2 className="w-5 h-5 text-brand-pink animate-spin" />
          ) : value ? (
            kind === "video" ? (
              <video src={value} className="w-full h-full object-cover" muted loop autoPlay playsInline />
            ) : (
              <img src={value} alt="" className="w-full h-full object-cover" />
            )
          ) : (
            <UploadCloud className="w-5 h-5 text-slate-400" />
          )}
        </div>
        <div className="flex flex-col gap-1.5 min-w-0">
          <input
            ref={inputRef}
            type="file"
            accept={kind === "image" ? "image/*" : "video/*"}
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-brand-charcoal text-white text-[10px] font-bold flex items-center gap-1.5 disabled:opacity-60 border-0 cursor-pointer w-max"
          >
            {busy ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" /> Uploading…
              </>
            ) : value ? (
              <>
                <RefreshCw className="w-3 h-3" /> Change {kind === "image" ? "photo" : "video"}
              </>
            ) : (
              <>
                <UploadCloud className="w-3 h-3" /> Upload from computer
              </>
            )}
          </button>
          {value && !busy && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="px-3 py-1.5 rounded-lg bg-white text-red-500 border border-red-100 text-[10px] font-bold flex items-center gap-1.5 cursor-pointer w-max hover:bg-red-50"
            >
              <Trash2 className="w-3 h-3" /> Remove
            </button>
          )}
        </div>
      </div>
      {hint && !error && <p className="text-[9px] text-brand-gray">{hint}</p>}
      {error && <p className="text-[10px] text-red-500 font-semibold">{error}</p>}
    </div>
  );
}
