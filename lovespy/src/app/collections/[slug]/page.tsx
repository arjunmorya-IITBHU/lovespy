"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Eye, ShoppingBag, Sparkles } from "lucide-react";
import { getSeasonalCampaigns, getCampaignProducts, getProducts, getEffectiveStock } from "@/lib/db";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";

export default function CollectionPage() {
  const params = useParams<{ slug: string }>();
  const slug = decodeURIComponent(String(params?.slug || "")).toLowerCase();
  const { addToCart, cart } = useCart();
  const { isAdmin } = useAuth();

  const campaign = getSeasonalCampaigns().find((c) => (c.slug || "").toLowerCase() === slug);
  // Hidden collections are only visible to the admin (to preview before switching on).
  const visible = !!campaign && (campaign.isEnabled || isAdmin);

  if (!visible || !campaign) {
    return (
      <div className="max-w-lg mx-auto text-center py-24 space-y-4">
        <h1 className="font-display font-bold text-2xl text-brand-charcoal">This collection isn't available</h1>
        <p className="text-sm text-brand-gray">It may have ended. Have a look at everything else we have.</p>
        <Link href="/shop" className="inline-flex px-6 py-3 bg-brand-pink text-white rounded-full text-xs font-bold">
          Browse all gifts
        </Link>
      </div>
    );
  }

  const products = getCampaignProducts(campaign);
  const all = getProducts();

  return (
    <div className="space-y-10 animate-slide-up">
      <Link href="/" className="inline-flex items-center gap-1 text-xs font-bold text-brand-gray hover:text-brand-pink">
        <ArrowLeft className="w-4 h-4" /> Back to home
      </Link>

      {!campaign.isEnabled && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold">
          Preview — this collection is hidden. Customers can't see it until you switch on "Show on Homepage" in the admin panel.
        </div>
      )}

      <section className="relative rounded-3xl overflow-hidden min-h-[220px] md:min-h-[300px] flex items-end bg-gradient-to-br from-brand-pink to-brand-lavender shadow-lg">
        {campaign.bannerImage && (
          <img src={campaign.bannerImage} alt={campaign.name} className="absolute inset-0 w-full h-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
        <div className="relative z-10 p-6 md:p-10 text-white space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5" /> Seasonal Collection
          </span>
          <h1 className="font-display font-extrabold text-3xl md:text-5xl leading-tight">{campaign.name}</h1>
          {campaign.tagline && <p className="text-sm md:text-base opacity-90 max-w-xl">{campaign.tagline}</p>}
        </div>
      </section>

      {products.length === 0 ? (
        <div className="text-center py-12 space-y-3 bg-slate-50 rounded-2xl border border-dashed border-brand-pink/20">
          <p className="text-sm text-brand-gray">New gifts for this collection are coming soon.</p>
          <Link href="/shop" className="inline-flex px-6 py-3 bg-brand-pink text-white rounded-full text-xs font-bold">
            Browse all gifts
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {products.map((product) => {
            const stock = getEffectiveStock(product.id, all);
            const inCart = cart.find((i) => i.id === product.id && i.type === "product")?.qty || 0;
            const soldOut = stock <= 0 || product.availability === "out-of-stock" || product.status === "out-of-stock";
            const crossed = product.crossedPrice || product.originalPrice;
            return (
              <div key={product.id} className="glass-card rounded-2xl overflow-hidden border-brand-pink/10 hover:shadow-lg transition-all flex flex-col bg-white">
                <Link href={`/shop/${product.slug}`} className="aspect-square w-full overflow-hidden bg-slate-100 block">
                  <img src={product.image} alt={product.name} loading="lazy" className="w-full h-full object-cover hover:scale-105 transition-transform duration-500" />
                </Link>
                <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                  <Link href={`/shop/${product.slug}`} className="font-bold text-xs sm:text-sm text-brand-charcoal line-clamp-2 hover:text-brand-pink">
                    {product.name}
                  </Link>
                  <div>
                    {crossed && crossed > product.price ? (
                      <span className="text-[10px] text-brand-gray line-through mr-1.5">₹{crossed}</span>
                    ) : null}
                    <strong className="text-sm sm:text-base font-display">₹{product.price}</strong>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Link
                      href={`/shop/${product.slug}`}
                      className="py-2 rounded-xl border border-slate-200 text-center font-bold text-[10px] sm:text-xs text-slate-700 flex items-center justify-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> View
                    </Link>
                    <button
                      disabled={soldOut || inCart >= stock}
                      onClick={() =>
                        addToCart({ id: product.id, name: product.name, price: product.price, qty: 1, type: "product", image: product.image })
                      }
                      className="py-2 rounded-xl bg-brand-pink text-white font-bold text-[10px] sm:text-xs flex items-center justify-center gap-1 border-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" /> {soldOut ? "Sold out" : inCart >= stock ? "Max" : "Add"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
