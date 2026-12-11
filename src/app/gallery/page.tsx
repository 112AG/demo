import { listGalleryCategories, listGalleryImages } from "@/lib/services/catalog";
import { GalleryGridClient } from "@/components/gallery/GalleryGridClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Photo Gallery",
  description: "Original photographs of Rajpoot Lawn exterior, banquet hall, wedding stage, mandap, seating, and Rajpoot Dhaba.",
};

export default async function GalleryPage() {
  const [categories, images] = await Promise.all([
    listGalleryCategories(),
    listGalleryImages(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
          Authentic Property Showcase
        </span>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
          Rajpoot Lawn Photo Gallery
        </h1>
        <p className="mt-3 text-sm text-[#252525]/75">
          Browse real photographs of our venue complex, chandelier banquet hall,
          floral wedding stage, crimson mandap pavilion, and Rajpoot Dhaba.
        </p>
      </div>

      <GalleryGridClient categories={categories} images={images} />
    </div>
  );
}
