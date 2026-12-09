"use client";

import React from "react";
import { getSiteInfo, getOffers } from "@/lib/db";

/**
 * Top banner. Scrolls through the offers from Admin → "Scrolling Offers Banner"
 * (only the ones switched on, in display order). Falls back to the text in
 * Admin → "Store Info & Contact" when no offer is on.
 */
export default function AnnouncementBar() {
  const { announcement } = getSiteInfo();
  if (!announcement.enabled) return null;

  const offers = getOffers()
    .filter((o) => o.isEnabled && o.text.trim())
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

  if (offers.length === 0) {
    if (!announcement.text.trim()) return null;
    return (
      <div className="bg-brand-charcoal text-white py-2 text-center text-xs font-semibold overflow-hidden">
        <span>{announcement.text}</span>
      </div>
    );
  }

  const bg = offers[0].bgColor || "#121212";
  // Enough copies to fill wide screens; the strip is duplicated so the loop is seamless.
  const repeat = Math.max(2, Math.ceil(6 / offers.length));
  const strip = Array.from({ length: repeat }, () => offers).flat();

  return (
    <div className="py-2 text-xs font-semibold overflow-hidden group" style={{ backgroundColor: bg }} aria-label="Offers">
      <div
        className="flex w-max animate-marquee group-hover:[animation-play-state:paused]"
        style={{ animationDuration: `${Math.max(20, strip.length * 6)}s` }}
      >
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0" aria-hidden={copy === 1}>
            {strip.map((o, i) => (
              <span key={`${copy}-${i}`} className="px-8 whitespace-nowrap" style={{ color: o.textColor || "#ffffff" }}>
                💖 {o.text}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
