"use client";

import React, { useState } from "react";
import { Phone, Mail, MapPin, Clock, MessageCircle, Instagram, Facebook, Linkedin, Youtube, Twitter, Send, CheckCircle } from "lucide-react";
import { getSiteInfo } from "@/lib/db";
import { safeUrl, telLink, whatsappLink } from "@/lib/siteInfo";

const TOPICS = ["General", "Order Help", "Bulk Gifting", "Custom Request", "Feedback"];

export default function ContactPage() {
  const info = getSiteInfo();
  const c = info.contact;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("General");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // hidden field to catch bots
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const socials = [
    { url: safeUrl(info.social.instagram), Icon: Instagram, label: "Instagram" },
    { url: safeUrl(info.social.facebook), Icon: Facebook, label: "Facebook" },
    { url: safeUrl(info.social.linkedin), Icon: Linkedin, label: "LinkedIn" },
    { url: safeUrl(info.social.youtube), Icon: Youtube, label: "YouTube" },
    { url: safeUrl(info.social.twitter), Icon: Twitter, label: "X / Twitter" },
  ].filter((s) => s.url);

  const cards = [
    c.phone && { Icon: Phone, label: "Call Us", value: c.phone, href: telLink(c.phone) },
    c.whatsapp && { Icon: MessageCircle, label: "WhatsApp", value: c.whatsapp, href: whatsappLink(c.whatsapp) },
    c.email && { Icon: Mail, label: "Email", value: c.email, href: `mailto:${c.email}` },
    c.address && { Icon: MapPin, label: "Visit / Write", value: c.address, href: safeUrl(c.mapUrl) },
    c.hours && { Icon: Clock, label: "Support Hours", value: c.hours, href: "" },
  ].filter(Boolean) as { Icon: any; label: string; value: string; href: string }[];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, topic, message, website }),
      });
      const data = await res.json();
      if (data.success) {
        setSent(true);
        setName(""); setEmail(""); setPhone(""); setMessage(""); setTopic("General");
      } else {
        setError(data.error || "Could not send your message.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const inputClass = "w-full text-xs p-3 rounded-xl border border-brand-pink/10 focus:outline-none focus:border-brand-pink bg-slate-50 focus:bg-white font-medium";

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-slide-up pb-12">
      <div className="text-center max-w-xl mx-auto space-y-1">
        <h1 className="font-display font-bold text-3xl bg-gradient-to-r from-brand-pink to-brand-lavender bg-clip-text text-transparent">
          Contact Us
        </h1>
        <p className="text-xs text-brand-gray">Questions about an order, bulk gifting or a custom surprise? We&apos;d love to help.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Contact details */}
        <div className="space-y-4">
          {cards.length === 0 && (
            <div className="glass-card p-6 rounded-3xl border border-brand-pink/10 bg-white text-xs text-brand-gray">
              Send us a message using the form and we&apos;ll get back to you soon.
            </div>
          )}
          {cards.map(({ Icon, label, value, href }) => {
            const inner = (
              <div className="glass-card p-5 rounded-2xl border border-brand-pink/10 bg-white flex items-start gap-3 hover:border-brand-pink transition-all">
                <div className="w-10 h-10 rounded-full bg-brand-pinkLight text-brand-pink flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-brand-gray">{label}</p>
                  <p className="text-xs font-bold text-brand-charcoal whitespace-pre-line mt-0.5">{value}</p>
                </div>
              </div>
            );
            return href ? (
              <a key={label} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="block">{inner}</a>
            ) : (
              <div key={label}>{inner}</div>
            );
          })}
          {socials.length > 0 && (
            <div className="glass-card p-5 rounded-2xl border border-brand-pink/10 bg-white space-y-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-brand-gray">Follow Us</p>
              <div className="flex gap-3 flex-wrap">
                {socials.map(({ url, Icon, label }) => (
                  <a key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}
                    className="w-9 h-9 rounded-full bg-brand-pinkLight text-brand-pink hover:bg-brand-pink hover:text-white transition-all flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Message form */}
        <div className="lg:col-span-2 glass-card p-6 md:p-8 rounded-3xl border border-brand-pink/10 shadow-sm bg-white">
          {sent ? (
            <div className="text-center py-12 space-y-4">
              <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto" />
              <h2 className="font-display font-bold text-xl text-brand-charcoal">Message sent!</h2>
              <p className="text-xs text-brand-gray">Thank you for reaching out. We&apos;ll reply as soon as we can.</p>
              <button onClick={() => setSent(false)} className="px-6 py-2.5 border border-brand-pink/20 rounded-full text-xs font-bold text-brand-pink bg-white hover:bg-brand-pinkLight transition-all">
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display font-bold text-lg text-brand-charcoal border-b border-brand-pink/5 pb-2">Send us a message</h2>
              {error && <div className="p-3 bg-red-50 border border-red-100 text-red-600 rounded-xl text-xs font-semibold">{error}</div>}
              <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" aria-hidden="true" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold uppercase text-brand-gray tracking-wider">Your Name *</label>
                  <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="E.g. Priya Sharma" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold uppercase text-brand-gray tracking-wider">Topic</label>
                  <select value={topic} onChange={(e) => setTopic(e.target.value)} className={inputClass}>
                    {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold uppercase text-brand-gray tracking-wider">Email</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold uppercase text-brand-gray tracking-wider">Phone</label>
                  <input type="tel" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} className={inputClass} placeholder="10-digit mobile number" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-extrabold uppercase text-brand-gray tracking-wider">Message *</label>
                <textarea required rows={6} value={message} onChange={(e) => setMessage(e.target.value)} className={inputClass} placeholder="How can we help? For orders, please include your order number." />
              </div>
              <p className="text-[10px] text-brand-gray">Please give an email or phone number so we can reply.</p>
              <button type="submit" disabled={sending}
                className="px-8 py-3.5 bg-gradient-to-r from-brand-pink to-brand-lavender text-white rounded-full text-xs font-bold hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer border-0 disabled:opacity-60">
                <Send className="w-4 h-4" /> {sending ? "Sending..." : "Send Message"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
