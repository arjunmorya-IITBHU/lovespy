"use client";

import React, { useState } from "react";
import { getSiteInfo, setSiteInfo } from "@/lib/db";
import { POLICY_PAGES, SiteInfo, PolicySlug } from "@/lib/siteInfo";

const inputClass = "w-full text-xs p-3 rounded-xl border border-brand-pink/10 focus:outline-none focus:border-brand-pink bg-slate-50";
const labelClass = "text-[10px] font-extrabold uppercase text-brand-gray tracking-wider";
const cardClass = "glass-card p-6 rounded-3xl border-brand-pink/10 bg-white space-y-4";
const titleClass = "font-bold text-xs uppercase tracking-wider text-brand-pink";

/** Admin: store details, contact info, social links, announcement bar, footer text and policy pages. */
export default function SiteInfoPanel({ showToast }: { showToast?: (msg: string) => void }) {
  const [info, setInfo] = useState<SiteInfo>(() => JSON.parse(JSON.stringify(getSiteInfo())));
  const [policyTab, setPolicyTab] = useState<PolicySlug>("delivery");

  const set = (section: keyof SiteInfo, field: string, value: any) =>
    setInfo((prev) => ({ ...prev, [section]: { ...(prev[section] as any), [field]: value } }));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSiteInfo(info);
    if (showToast) showToast("Store info saved."); else alert("Store info saved.");
  };

  const field = (section: "contact" | "social" | "business", key: string, label: string, placeholder = "", type = "text") => (
    <div className="space-y-1">
      <label className={labelClass}>{label}</label>
      <input
        type={type}
        value={(info[section] as any)[key] || ""}
        onChange={(e) => set(section, key, e.target.value)}
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center border-b border-brand-pink/5 pb-2">
        <div>
          <h2 className="font-display font-bold text-lg text-brand-charcoal">Store Info & Contact</h2>
          <p className="text-[10px] text-brand-gray">Contact details, social links, announcement bar, footer and policy pages shown across the site.</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
        <div className={cardClass}>
          <h3 className={titleClass}>Customer Login</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {([
              ["simple", "Name + mobile number only", "Fastest. No code is sent. For privacy, customers see only orders placed from their own phone/browser."],
              ["otp", "With verification code", "A 6-digit code by SMS or email. Customers see all their orders on any device. Needs Gmail (free) or Twilio set up."],
            ] as const).map(([mode, title, desc]) => (
              <label key={mode} className={`p-4 rounded-2xl border cursor-pointer transition-all ${info.login.mode === mode ? "border-brand-pink bg-brand-pinkLight/40" : "border-brand-pink/10 bg-white hover:border-brand-pink/40"}`}>
                <div className="flex items-center gap-2">
                  <input type="radio" name="login-mode" checked={info.login.mode === mode} onChange={() => set("login", "mode", mode)} className="text-brand-pink focus:ring-brand-pink" />
                  <span className="text-xs font-bold text-brand-charcoal">{title}</span>
                </div>
                <p className="text-[10px] text-brand-gray mt-1.5 leading-relaxed">{desc}</p>
              </label>
            ))}
          </div>
        </div>

        <div className={cardClass}>
          <h3 className={titleClass}>Prices & Charges (₹)</h3>
          <p className="text-[10px] text-brand-gray -mt-2">Used everywhere on the site and when the server calculates the order total.</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {([
              ["photoPrice", "Per Photo Print"],
              ["voiceQrPrice", "Voice Message QR"],
              ["surprisePagePrice", "Custom Surprise Page"],
              ["midnightCharge", "Midnight Delivery Extra"],
            ] as const).map(([key, label]) => (
              <div key={key} className="space-y-1">
                <label className={labelClass}>{label}</label>
                <input
                  type="number"
                  min={0}
                  value={info.pricing[key]}
                  onChange={(e) => set("pricing", key, Math.max(0, Number(e.target.value) || 0))}
                  className={inputClass}
                />
              </div>
            ))}
          </div>
          <p className="text-[10px] text-brand-gray">Delivery charge and free-shipping limit are in &quot;Delivery &amp; Shiprocket Settings&quot;.</p>
        </div>

        <div className={cardClass}>
          <h3 className={titleClass}>Top Banner (top of every page)</h3>
          <p className="text-[10px] text-brand-gray -mt-2">The banner scrolls through your offers from the &quot;Scrolling Offers Banner&quot; tab. If no offer is switched on, it shows the text below instead.</p>
          <div className="flex items-center gap-2.5">
            <input
              type="checkbox"
              id="announce-enabled"
              checked={info.announcement.enabled}
              onChange={(e) => set("announcement", "enabled", e.target.checked)}
              className="rounded text-brand-pink focus:ring-brand-pink"
            />
            <label htmlFor="announce-enabled" className="text-xs font-semibold text-brand-charcoal">Show top banner</label>
          </div>
          <input value={info.announcement.text} onChange={(e) => set("announcement", "text", e.target.value)} className={inputClass} placeholder="Text shown when no offers are switched on" />
        </div>

        <div className={cardClass}>
          <h3 className={titleClass}>Contact Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {field("contact", "phone", "Phone Number", "+91 98765 43210", "tel")}
            {field("contact", "whatsapp", "WhatsApp Number", "9876543210", "tel")}
            {field("contact", "email", "Email", "hello@lovespy.in", "email")}
            {field("contact", "hours", "Support Hours", "Mon – Sat, 10 AM – 7 PM")}
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Address</label>
            <textarea rows={2} value={info.contact.address} onChange={(e) => set("contact", "address", e.target.value)} className={inputClass} placeholder="Shop / office address" />
          </div>
          {field("contact", "mapUrl", "Google Maps Link (optional)", "https://maps.google.com/...")}
        </div>

        <div className={cardClass}>
          <h3 className={titleClass}>Social Media Links</h3>
          <p className="text-[10px] text-brand-gray -mt-2">Leave a field empty to hide that icon.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {field("social", "instagram", "Instagram", "https://instagram.com/yourpage")}
            {field("social", "linkedin", "LinkedIn", "https://linkedin.com/in/yourname")}
            {field("social", "facebook", "Facebook", "https://facebook.com/yourpage")}
            {field("social", "youtube", "YouTube", "https://youtube.com/@yourchannel")}
            {field("social", "twitter", "X / Twitter", "https://x.com/yourhandle")}
          </div>
        </div>

        <div className={cardClass}>
          <h3 className={titleClass}>Business Details (invoices & shipping labels)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {field("business", "legalName", "Business / Legal Name", "Lovespy")}
            {field("business", "gstin", "GSTIN (if registered)", "Leave empty if not registered")}
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Billing & Return Address</label>
            <textarea rows={2} value={info.business.address} onChange={(e) => set("business", "address", e.target.value)} className={inputClass} placeholder="Printed on invoices and as the return address on labels" />
          </div>
        </div>

        <div className={cardClass}>
          <h3 className={titleClass}>Footer</h3>
          <div className="space-y-1">
            <label className={labelClass}>About Text</label>
            <textarea rows={3} value={info.footer.about} onChange={(e) => set("footer", "about", e.target.value)} className={inputClass} />
          </div>
          <div className="space-y-1">
            <label className={labelClass}>Copyright Line</label>
            <input value={info.footer.copyright} onChange={(e) => set("footer", "copyright", e.target.value)} className={inputClass} />
          </div>
        </div>

        <div className={cardClass}>
          <h3 className={titleClass}>Policy Pages</h3>
          <p className="text-[10px] text-brand-gray -mt-2">Shown in the footer. Razorpay also asks for these pages when activating your account. Please review the default text.</p>
          <div className="flex flex-wrap gap-2">
            {POLICY_PAGES.map((p) => (
              <button
                type="button"
                key={p.slug}
                onClick={() => setPolicyTab(p.slug)}
                className={`px-3 py-1.5 rounded-full text-[10px] font-bold border transition-all ${policyTab === p.slug ? "bg-brand-pink text-white border-brand-pink" : "bg-white text-brand-charcoal border-brand-pink/15 hover:border-brand-pink"}`}
              >
                {p.title}
              </button>
            ))}
          </div>
          <textarea
            rows={12}
            value={info.policies[policyTab]}
            onChange={(e) => setInfo((prev) => ({ ...prev, policies: { ...prev.policies, [policyTab]: e.target.value } }))}
            className={inputClass}
          />
          <a href={`/policies/${policyTab}`} target="_blank" className="text-[10px] font-bold text-brand-pink hover:underline">Preview page ↗</a>
        </div>

        <button type="submit" className="px-8 py-3.5 bg-gradient-to-r from-brand-pink to-brand-lavender text-white rounded-full text-xs font-bold hover:shadow-lg transition-all border-0 cursor-pointer">
          Save Store Info
        </button>
      </form>
    </div>
  );
}
