"use client";

import React, { useEffect, useState } from "react";
import { Mail, Phone, Trash2, Check, Download } from "lucide-react";

type Message = { id: string; name: string; email: string; phone: string; topic: string; message: string; isRead: boolean; createdAt: string };
type Subscriber = { id: string; email: string; createdAt: string };

const fmt = (d: string) =>
  new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Admin: contact form messages and newsletter subscribers. */
export default function InboxPanel() {
  const [tab, setTab] = useState<"messages" | "subscribers">("messages");
  const [messages, setMessages] = useState<Message[]>([]);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/inbox", { credentials: "same-origin", cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setMessages(data.messages);
        setSubscribers(data.subscribers);
        setError("");
      } else setError(data.error || "Could not load messages.");
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const act = async (action: string, id: string) => {
    if ((action === "delete" || action === "deleteSubscriber") && !confirm("Delete permanently?")) return;
    const res = await fetch("/api/admin/inbox", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action, id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!data.success) return alert(data.error || "Action failed.");
    if (action === "delete") setMessages((m) => m.filter((x) => x.id !== id));
    else if (action === "deleteSubscriber") setSubscribers((s) => s.filter((x) => x.id !== id));
    else setMessages((m) => m.map((x) => (x.id === id ? { ...x, isRead: action === "read" } : x)));
  };

  const exportCsv = () => {
    const csv = "email,subscribed_at\n" + subscribers.map((s) => `${s.email},${new Date(s.createdAt).toISOString()}`).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "lovespy-subscribers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const unread = messages.filter((m) => !m.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center border-b border-brand-pink/5 pb-2">
        <div>
          <h2 className="font-display font-bold text-lg text-brand-charcoal">Messages & Subscribers</h2>
          <p className="text-[10px] text-brand-gray">Contact form enquiries and newsletter sign-ups.</p>
        </div>
        <button onClick={load} className="px-4 py-2 border border-brand-pink/20 rounded-full text-[10px] font-bold text-brand-pink bg-white hover:bg-brand-pinkLight">Refresh</button>
      </div>

      <div className="flex gap-2">
        <button onClick={() => setTab("messages")} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${tab === "messages" ? "bg-brand-pink text-white" : "bg-slate-100 text-brand-charcoal"}`}>
          Messages ({messages.length}{unread ? `, ${unread} new` : ""})
        </button>
        <button onClick={() => setTab("subscribers")} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${tab === "subscribers" ? "bg-brand-pink text-white" : "bg-slate-100 text-brand-charcoal"}`}>
          Subscribers ({subscribers.length})
        </button>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-100 text-red-600 rounded-xl text-xs font-semibold">{error}</div>}
      {loading && <p className="text-xs text-brand-gray">Loading…</p>}

      {!loading && tab === "messages" && (
        messages.length === 0 ? (
          <p className="text-xs text-brand-gray py-10 text-center">No messages yet.</p>
        ) : (
          <div className="space-y-3">
            {messages.map((m) => (
              <div key={m.id} className={`border rounded-2xl p-5 text-xs space-y-3 bg-white ${m.isRead ? "border-slate-200" : "border-brand-pink shadow-sm"}`}>
                <div className="flex justify-between items-start gap-3 flex-wrap">
                  <div>
                    <p className="font-bold text-brand-charcoal flex items-center gap-2">
                      {m.name}
                      <span className="px-2 py-0.5 rounded-full bg-brand-pinkLight text-brand-pink text-[9px] font-bold">{m.topic}</span>
                      {!m.isRead && <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[9px] font-bold">NEW</span>}
                    </p>
                    <p className="text-[10px] text-brand-gray mt-0.5">{fmt(m.createdAt)}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => act(m.isRead ? "unread" : "read", m.id)} title={m.isRead ? "Mark unread" : "Mark read"} className="p-2 rounded-lg border border-slate-200 hover:border-brand-pink text-slate-500 hover:text-brand-pink bg-white"><Check className="w-3.5 h-3.5" /></button>
                    <button onClick={() => act("delete", m.id)} title="Delete" className="p-2 rounded-lg border border-red-100 text-red-500 hover:bg-red-50 bg-white"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
                <p className="text-brand-charcoal whitespace-pre-line leading-relaxed">{m.message}</p>
                <div className="flex gap-4 flex-wrap text-[11px] font-semibold">
                  {m.email && <a href={`mailto:${m.email}`} className="text-brand-pink hover:underline flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {m.email}</a>}
                  {m.phone && <a href={`tel:${m.phone}`} className="text-brand-pink hover:underline flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {m.phone}</a>}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {!loading && tab === "subscribers" && (
        <div className="space-y-3">
          {subscribers.length > 0 && (
            <button onClick={exportCsv} className="px-4 py-2 bg-brand-charcoal text-white rounded-full text-[10px] font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> Export CSV</button>
          )}
          {subscribers.length === 0 ? (
            <p className="text-xs text-brand-gray py-10 text-center">No subscribers yet.</p>
          ) : (
            <div className="border border-slate-200 rounded-2xl bg-white divide-y divide-slate-100">
              {subscribers.map((s) => (
                <div key={s.id} className="flex justify-between items-center px-5 py-3 text-xs">
                  <span className="font-semibold text-brand-charcoal">{s.email}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-brand-gray">{fmt(s.createdAt)}</span>
                    <button onClick={() => act("deleteSubscriber", s.id)} className="text-red-500 hover:text-red-700"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
