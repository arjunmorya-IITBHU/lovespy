"use client";

import React from "react";
import { Download, Image as ImageIcon, Mic, Video, Mail } from "lucide-react";

// Shows everything a customer uploaded or wrote for one order item:
// photos (with full-quality download for printing), voice notes, videos,
// letters, names and wish-theme choices.

const isFileUrl = (v: unknown): v is string =>
  typeof v === "string" && (v.startsWith("https://") || v.startsWith("http://") || v.startsWith("/api/uploads/"));

/** Original, full-quality file for printing (removes the web-size optimisation and forces a download). */
export const downloadUrl = (url: string) =>
  url.includes("res.cloudinary.com")
    ? url.replace(/\/upload\/f_auto,q_auto,c_limit,w_2000\//, "/upload/").replace("/upload/", "/upload/fl_attachment/")
    : url;

const isAudioOrVideo = (url: string) => /\/video\/upload\//.test(url) || /\.(mp3|m4a|wav|ogg|webm|mp4|mov|aac)(\?|$)/i.test(url);

function FileLink({ url, label }: { url: string; label: string }) {
  return (
    <a href={downloadUrl(url)} target="_blank" rel="noopener noreferrer" download
      className="inline-flex items-center gap-1 px-2.5 py-1 bg-brand-pinkLight hover:bg-brand-pink text-brand-pink hover:text-white transition-colors rounded text-[9px] font-extrabold">
      <Download className="w-3 h-3" /> {label}
    </a>
  );
}

function PhotoGrid({ urls, title }: { urls: string[]; title: string }) {
  if (!urls.length) return null;
  return (
    <div className="space-y-1.5">
      <p className="font-bold text-[10px] uppercase text-brand-gray flex items-center gap-1"><ImageIcon className="w-3 h-3" /> {title} ({urls.length})</p>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {urls.map((url, i) => (
          <div key={i} className="space-y-1">
            <a href={url} target="_blank" rel="noopener noreferrer" className="group relative block aspect-square rounded-xl overflow-hidden border bg-slate-200">
              <img src={url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
              <span className="absolute bottom-1 right-1 bg-black/60 text-white text-[8px] font-bold px-1.5 py-0.5 rounded">View ↗</span>
            </a>
            <FileLink url={url} label="Original" />
          </div>
        ))}
      </div>
    </div>
  );
}

function MediaRow({ url, title, icon }: { url: string; title: string; icon: React.ReactNode }) {
  const video = /\/video\/upload\//.test(url) && !/\.(mp3|m4a|wav|ogg|aac)/i.test(url) && /\.(mp4|mov|webm)/i.test(url);
  return (
    <div className="space-y-1.5 bg-white p-2.5 rounded-xl border">
      <div className="flex justify-between items-center gap-2">
        <p className="font-bold text-[10px] uppercase text-brand-gray flex items-center gap-1">{icon} {title}</p>
        <FileLink url={url} label="Download" />
      </div>
      {video ? (
        <video src={url} controls className="w-full max-h-56 rounded-lg bg-black" />
      ) : (
        <audio src={url} controls className="w-full h-9" />
      )}
    </div>
  );
}

function TextRow({ label, value }: { label: string; value?: string }) {
  if (!value || !String(value).trim()) return null;
  return (
    <div>
      <p className="font-bold text-[10px] uppercase text-brand-gray">{label}</p>
      <p className="text-xs text-brand-charcoal whitespace-pre-line bg-white p-2.5 rounded-xl border mt-0.5">{value}</p>
    </div>
  );
}

export default function OrderMedia({ item }: { item: any }) {
  const d = item?.details;
  if (!d || typeof d !== "object") return null;
  const p = d.personalization || {};

  const photos: string[] = [...(Array.isArray(d.photos) ? d.photos : []), ...(Array.isArray(p.photos) ? p.photos : [])].filter(isFileUrl);
  const oldPhotoNames: string[] = [...(Array.isArray(d.photos) ? d.photos : []), ...(Array.isArray(p.photos) ? p.photos : [])].filter(
    (x: unknown) => typeof x === "string" && !isFileUrl(x)
  );
  const voice = [d.voiceRecordingUrl, p.voiceFileUrl, d.voiceRecording, d.audioFile].filter(isFileUrl);
  const videos: string[] = (Array.isArray(d.videos) ? d.videos : []).filter(isFileUrl);
  const theme = p.wishTheme || {};
  const themeFiles = [theme.backgroundUrl, theme.audioUrl].filter(isFileUrl);
  const texts: [string, string | undefined][] = [
    ["Receiver Name", d.receiverName],
    ["Sender Name", d.senderName],
    ["Personal Letter", d.personalLetter || p.letter],
    ["Greeting Card", p.card],
    ["Name Tag", p.nameTag],
  ];
  const messages = d.messages && typeof d.messages === "object" ? Object.entries(d.messages).filter(([, v]) => typeof v === "string" && (v as string).trim()) : [];

  const hasAnything = photos.length || voice.length || videos.length || themeFiles.length || texts.some(([, v]) => v && String(v).trim()) || messages.length || oldPhotoNames.length;
  if (!hasAnything) return null;

  return (
    <div className="mt-3 p-3 rounded-2xl bg-brand-pinkLight/30 border border-brand-pink/10 space-y-3">
      <p className="font-bold text-[11px] uppercase tracking-wider text-brand-pink">Customer Uploads & Messages</p>
      {texts.map(([label, value]) => <TextRow key={label} label={label} value={value} />)}
      {messages.map(([k, v]) => <TextRow key={k} label={`Message (${k})`} value={v as string} />)}
      <PhotoGrid urls={photos} title="Photos" />
      {oldPhotoNames.length > 0 && (
        <p className="text-[10px] text-slate-500 italic">Photo names only (uploaded before file storage was added): {oldPhotoNames.join(", ")}</p>
      )}
      {voice.map((url, i) => <MediaRow key={`v${i}`} url={url} title={voice.length > 1 ? `Voice Note ${i + 1}` : "Voice Note"} icon={<Mic className="w-3 h-3" />} />)}
      {videos.map((url, i) => <MediaRow key={`vid${i}`} url={url} title={`Video ${i + 1}`} icon={<Video className="w-3 h-3" />} />)}
      {theme.custom && (
        <div className="space-y-1.5">
          <p className="font-bold text-[10px] uppercase text-brand-gray flex items-center gap-1"><Mail className="w-3 h-3" /> Custom Wish Theme</p>
          {isFileUrl(theme.backgroundUrl) && <PhotoGrid urls={[theme.backgroundUrl]} title="Theme Background" />}
          {isFileUrl(theme.audioUrl) && <MediaRow url={theme.audioUrl} title={`Theme Music${theme.audioName ? ` (${theme.audioName})` : ""}`} icon={<Mic className="w-3 h-3" />} />}
        </div>
      )}
      {!theme.custom && theme.id && <p className="text-[10px] text-slate-600"><strong>Wish Theme:</strong> {theme.id}</p>}
    </div>
  );
}
