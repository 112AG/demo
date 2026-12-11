import {
  getBusinessProfile,
  listMenuCategories,
  listMenuItems,
} from "@/lib/services/catalog";
import { RestaurantClient } from "@/components/restaurant/RestaurantClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Rajpoot Dhaba | Associated Dining",
  description: "Explore Rajpoot Dhaba menu specialties and table reservations alongside Rajpoot Lawn.",
};

export default async function RestaurantPage() {
  const [profile, categories, items] = await Promise.all([
    getBusinessProfile(),
    listMenuCategories(),
    listMenuItems(false),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
        <div className="lg:col-span-6 space-y-4">
          <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
            Associated Restaurant Wing
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
            {profile.associated_business}
          </h1>
          <p className="text-sm sm:text-base text-[#252525]/80 leading-relaxed">
            Warm traditional meals, tandoor specialties, and event catering
            hospitality paired directly with Rajpoot Lawn celebrations. Menu
            dishes and pricing are managed dynamically by our team.
          </p>
        </div>
        <div className="lg:col-span-6">
          <img
            src="/images/rajpoot-dhaba.jpg"
            alt="Rajpoot Dhaba exterior"
            className="rounded-2xl border-2 border-[#C8A96B]/40 shadow-lg h-80 w-full object-cover"
          />
        </div>
      </div>

      <RestaurantClient categories={categories} items={items} />
    </div>
  );
}
