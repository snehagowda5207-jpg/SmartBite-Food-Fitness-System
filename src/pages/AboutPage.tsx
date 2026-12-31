import { ShieldCheck, Scale, Sparkles, Database } from 'lucide-react';
import type { AppPage } from '../types.ts';

interface AboutPageProps {
  onNavigate: (page: AppPage) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="space-y-4 border-b border-[#E6E3D8] pb-8">
        <p className="text-sm font-medium text-[#1D6F42]">About SmartBite</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#14221B] text-balance">
          Online food ordering built around clarity and everyday fitness
        </h1>
        <p className="text-base text-[#53625A] leading-relaxed max-w-3xl">
          SmartBite brings restaurant discovery, ingredient transparency, allergen warnings, and daily nutrition tracking into one simple workspace—so you can enjoy real meals without guessing what is on your plate.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-8">
        <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-2.5">
          <ShieldCheck className="w-5 h-5 text-[#1D6F42]" />
          <h2 className="font-display text-lg font-semibold text-[#14221B]">
            Allergen-first ordering
          </h2>
          <p className="text-sm text-[#53625A] leading-relaxed">
            Every menu item maps directly to its underlying ingredients and known allergens (Peanuts, Milk, Soy, Gluten, Eggs, Seafood, Tree Nuts, and Sesame). When your profile matches a dish allergen, SmartBite warns you before adding to cart and excludes those items from recommendations.
          </p>
        </div>

        <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-2.5">
          <Scale className="w-5 h-5 text-[#1D6F42]" />
          <h2 className="font-display text-lg font-semibold text-[#14221B]">
            Accurate order-based tracking
          </h2>
          <p className="text-sm text-[#53625A] leading-relaxed">
            Daily nutrition targets use the standard Mifflin-St Jeor equation (documented in our companion Java NutritionCalculator module). Only eligible non-cancelled orders are logged to your nutrition history, and duplicate order logs are prevented at the database level.
          </p>
        </div>

        <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-2.5">
          <Sparkles className="w-5 h-5 text-[#1D6F42]" />
          <h2 className="font-display text-lg font-semibold text-[#14221B]">
            Transparent recommendations
          </h2>
          <p className="text-sm text-[#53625A] leading-relaxed">
            SmartBite clearly distinguishes between our instant Rule-Based Nutrition Engine and live Gemini AI recommendations. Both pipelines enforce your dietary preferences and allergy exclusions strictly before returning dish suggestions.
          </p>
        </div>

        <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-2.5">
          <Database className="w-5 h-5 text-[#1D6F42]" />
          <h2 className="font-display text-lg font-semibold text-[#14221B]">
            Relational SQLite backbone
          </h2>
          <p className="text-sm text-[#53625A] leading-relaxed">
            All accounts, restaurants, categories, dishes, ingredients, allergens, carts, orders, simulated payments, reviews, and nutrition logs are stored inside a normalized 22-table SQLite database with enforced foreign keys and transactional checkout.
          </p>
        </div>
      </div>

      <div className="bg-[#F2F0E8] border border-[#E6E3D8] rounded-xl p-6 space-y-2">
        <h3 className="font-display font-semibold text-[#14221B]">Important notices</h3>
        <p className="text-sm text-[#53625A] leading-relaxed">
          All menu nutrition figures are clearly labelled sample data that administrators can edit at any time. Calorie and protein targets are educational estimates—not medical prescriptions. Online payments inside this development environment use a clearly labelled simulated payment option and do not charge real cards.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => onNavigate('menu')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer"
        >
          Browse Food Menu
        </button>
        <button
          onClick={() => onNavigate('register')}
          className="px-5 py-2.5 text-sm font-semibold text-[#14221B] bg-white border border-[#D9D6C9] hover:bg-[#F2F0E8] rounded-lg cursor-pointer"
        >
          Create Account
        </button>
      </div>
    </div>
  );
}
