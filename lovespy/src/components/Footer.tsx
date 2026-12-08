"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Instagram, Twitter, Youtube, Facebook, Linkedin, MessageCircle, Phone, Mail, MapPin, ChevronRight } from "lucide-react";
import Logo from "@/components/Logo";
import { getSiteInfo } from "@/lib/db";
import { POLICY_PAGES, safeUrl, telLink, whatsappLink } from "@/lib/siteInfo";

export default function Footer() {
  const info = getSiteInfo();
  const [email, setEmail] = useState("");
  const [subMsg, setSubMsg] = useState("");
  const [subOk, setSubOk] = useState(false);
  const [subLoading, setSubLoading] = useState(false);

  const socials = [
    { url: safeUrl(info.social.instagram), Icon: Instagram, label: "Instagram" },
    { url: safeUrl(info.social.facebook), Icon: Facebook, label: "Facebook" },
    { url: safeUrl(info.social.linkedin), Icon: Linkedin, label: "LinkedIn" },
    { url: safeUrl(info.social.youtube), Icon: Youtube, label: "YouTube" },
    { url: safeUrl(info.social.twitter), Icon: Twitter, label: "X / Twitter" },
    { url: whatsappLink(info.contact.whatsapp), Icon: MessageCircle, label: "WhatsApp" },
  ].filter((s) => s.url);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubLoading(true);
    setSubMsg("");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      setSubOk(!!data.success);
      setSubMsg(data.success ? data.message : data.error || "Could not subscribe.");
      if (data.success) setEmail("");
    } catch {
      setSubOk(false);
      setSubMsg("Network error. Please try again.");
    } finally {
      setSubLoading(false);
    }
  };

  return (
    <footer className="bg-brand-charcoal text-slate-300 py-16 border-t border-brand-pink/10 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-12">

        <div className="space-y-4">
          <Link href="/" className="flex items-center gap-3">
            <Logo className="w-12 h-12" />
            <span className="font-display font-bold text-xl tracking-wider text-white">LOVESPY</span>
          </Link>
          <p className="text-xs text-slate-400 max-w-sm">{info.footer.about}</p>
          {socials.length > 0 && (
            <div className="flex gap-4 flex-wrap">
              {socials.map(({ url, Icon, label }) => (
                <a
                  key={label}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="w-8 h-8 rounded-full bg-slate-800 hover:bg-brand-pink hover:text-white transition-all flex items-center justify-center text-slate-400"
                >
                  <Icon className="w-4 h-4" />
                </a>
              ))}
            </div>
          )}
          <ul className="space-y-1.5 text-xs text-slate-400">
            {info.contact.phone && (
              <li><a href={telLink(info.contact.phone)} className="hover:text-brand-pink transition-colors flex items-center gap-2"><Phone className="w-3.5 h-3.5" /> {info.contact.phone}</a></li>
            )}
            {info.contact.email && (
              <li><a href={`mailto:${info.contact.email}`} className="hover:text-brand-pink transition-colors flex items-center gap-2"><Mail className="w-3.5 h-3.5" /> {info.contact.email}</a></li>
            )}
            {info.contact.address && (
              <li className="flex items-start gap-2"><MapPin className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" /> <span className="whitespace-pre-line">{info.contact.address}</span></li>
            )}
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-white text-sm mb-4 tracking-wider uppercase">Quick Links</h4>
          <ul className="space-y-2 text-xs">
            <li><Link href="/shop?type=gifts" className="hover:text-brand-pink transition-colors">Gifts</Link></li>
            <li><Link href="/hamper-builder" className="hover:text-brand-pink transition-colors">Build Your Own Hamper</Link></li>
            <li><Link href="/digital-wishes" className="hover:text-brand-pink transition-colors">Custom Surprise Page</Link></li>
            <li><Link href="/tracking" className="hover:text-brand-pink transition-colors">Track Your Order</Link></li>
            <li><Link href="/contact" className="hover:text-brand-pink transition-colors">Contact Us</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-white text-sm mb-4 tracking-wider uppercase">Customer Policy</h4>
          <ul className="space-y-2 text-xs">
            {POLICY_PAGES.map((p) => (
              <li key={p.slug}><Link href={`/policies/${p.slug}`} className="hover:text-brand-pink transition-colors">{p.title}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-white text-sm mb-4 tracking-wider uppercase">Subscribe to Updates</h4>
          <p className="text-xs text-slate-400 mb-3">Join the Lovespy club for secret discounts & early drops.</p>
          <form onSubmit={handleSubscribe} className="relative">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your best email"
              className="w-full bg-slate-800 border border-slate-700 text-xs px-4 py-2.5 rounded-lg text-white focus:outline-none focus:border-brand-pink pr-10"
            />
            <button type="submit" disabled={subLoading} aria-label="Subscribe" className="absolute right-2 top-2 text-brand-pink hover:text-white transition-colors disabled:opacity-50">
              <ChevronRight className="w-5 h-5" />
            </button>
          </form>
          {subMsg && <p className={`text-[11px] mt-2 font-semibold ${subOk ? "text-emerald-400" : "text-red-400"}`}>{subMsg}</p>}
        </div>

      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-800 mt-12 pt-8 text-center text-xs text-slate-500">
        <p>{info.footer.copyright}</p>
      </div>
    </footer>
  );
}
