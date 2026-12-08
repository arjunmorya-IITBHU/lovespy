"use client";

import React from "react";
import { getSiteInfo } from "@/lib/db";

/** Top announcement strip — text is set in Admin → Store Info & Contact. */
export default function AnnouncementBar() {
  const { announcement } = getSiteInfo();
  if (!announcement.enabled || !announcement.text.trim()) return null;
  return (
    <div className="bg-brand-charcoal text-white py-2 text-center text-xs font-semibold overflow-hidden">
      <span>{announcement.text}</span>
    </div>
  );
}
