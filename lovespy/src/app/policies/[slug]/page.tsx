"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getSiteInfo } from "@/lib/db";
import { POLICY_PAGES, PolicySlug } from "@/lib/siteInfo";

export default function PolicyPage() {
  const params = useParams<{ slug: string }>();
  const page = POLICY_PAGES.find((p) => p.slug === params.slug);
  const text = page ? getSiteInfo().policies[page.slug as PolicySlug] || "" : "";

  if (!page) {
    return (
      <div className="max-w-md mx-auto text-center py-20 space-y-4">
        <p className="text-sm font-bold text-brand-charcoal">Page not found.</p>
        <Link href="/" className="text-xs font-bold text-brand-pink hover:underline">Back to home</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-slide-up pb-12">
      <div className="text-center space-y-1">
        <h1 className="font-display font-bold text-3xl bg-gradient-to-r from-brand-pink to-brand-lavender bg-clip-text text-transparent">{page.title}</h1>
      </div>
      <div className="glass-card p-6 md:p-10 rounded-3xl border border-brand-pink/10 shadow-sm bg-white">
        <div className="text-sm text-brand-charcoal leading-relaxed whitespace-pre-line">{text}</div>
      </div>
      <div className="flex flex-wrap justify-center gap-3 text-[11px] font-bold">
        {POLICY_PAGES.filter((p) => p.slug !== page.slug).map((p) => (
          <Link key={p.slug} href={`/policies/${p.slug}`} className="px-4 py-2 rounded-full border border-brand-pink/15 bg-white text-brand-charcoal hover:text-brand-pink hover:border-brand-pink transition-all">
            {p.title}
          </Link>
        ))}
        <Link href="/contact" className="px-4 py-2 rounded-full border border-brand-pink/15 bg-white text-brand-charcoal hover:text-brand-pink hover:border-brand-pink transition-all">Contact Us</Link>
      </div>
    </div>
  );
}
