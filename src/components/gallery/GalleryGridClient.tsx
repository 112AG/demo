"use client";

import { useState } from "react";
import type { GalleryCategory, GalleryImage } from "@/types/domain";

export function GalleryGridClient({
  categories,
  images,
}: {
  categories: GalleryCategory[];
  images: GalleryImage[];
}) {
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [lightboxImg, setLightboxImg] = useState<GalleryImage | null>(null);

  const filtered =
    selectedCat === "all"
      ? images
      : images.filter((i) => i.category_slug === selectedCat);

  return (
    <div>
      <div className="flex flex-wrap justify-center gap-2.5 mb-8">
        <button
          type="button"
          onClick={() => setSelectedCat("all")}
          className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
            selectedCat === "all"
              ? "bg-[#651B2D] text-white"
              : "border border-[#C8A96B]/50 bg-white text-[#252525] hover:bg-[#FAF7F0]"
          }`}
        >
          All Photographs ({images.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCat(cat.slug)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              selectedCat === cat.slug
                ? "bg-[#651B2D] text-white"
                : "border border-[#C8A96B]/50 bg-white text-[#252525] hover:bg-[#FAF7F0]"
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((img) => (
          <button
            key={img.id}
            type="button"
            onClick={() => setLightboxImg(img)}
            className="luxury-card group overflow-hidden rounded-2xl text-left transition hover:-translate-y-1"
          >
            <div className="relative h-64 w-full overflow-hidden bg-stone-100">
              <img
                src={img.image_url}
                alt={img.title}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              {img.category_name && (
                <span className="absolute top-3 left-3 rounded-full bg-[#651B2D]/90 px-3 py-1 text-[11px] font-semibold text-[#FAF7F0]">
                  {img.category_name}
                </span>
              )}
            </div>
            <div className="p-5">
              <h3 className="font-serif text-xl font-bold text-[#651B2D]">
                {img.title}
              </h3>
              {img.caption && (
                <p className="mt-1.5 text-xs text-[#252525]/75 leading-relaxed">
                  {img.caption}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>

      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxImg(null)}
        >
          <div
            className="max-w-4xl w-full rounded-2xl bg-white overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImg.image_url}
              alt={lightboxImg.title}
              className="max-h-[75vh] w-full object-contain bg-black"
            />
            <div className="flex items-center justify-between p-4">
              <div>
                <h4 className="font-serif text-xl font-bold text-[#651B2D]">
                  {lightboxImg.title}
                </h4>
                {lightboxImg.caption && (
                  <p className="text-xs text-[#252525]/75">{lightboxImg.caption}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightboxImg(null)}
                className="rounded-full bg-[#651B2D] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
