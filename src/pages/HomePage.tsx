import { ArrowRight, ShieldCheck, Flame, UtensilsCrossed } from 'lucide-react';
import type { AppPage, FoodItem, Restaurant, User } from '../types.ts';
import { FoodCard } from '../components/FoodCard.tsx';
import { DishVisual } from '../components/DishVisual.tsx';

interface HomePageProps {
  user: User | null;
  popularFoods: FoodItem[];
  restaurants: Restaurant[];
  favouriteIds: Set<number>;
  userAllergenNames: string[];
  onNavigate: (page: AppPage) => void;
  onOpenFood: (id: number) => void;
  onOpenRestaurant: (id: number) => void;
  onAddFood: (food: FoodItem) => void;
  onToggleFavourite: (foodId: number) => void;
}

export function HomePage({
  user,
  popularFoods,
  restaurants,
  favouriteIds,
  userAllergenNames,
  onNavigate,
  onOpenFood,
  onOpenRestaurant,
  onAddFood,
  onToggleFavourite,
}: HomePageProps) {
  return (
    <div className="space-y-16 pb-16">
      {/* Section 1: Split Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-sm font-medium text-[#1D6F42]">
              Food ordering · Ingredient transparency · Daily nutrition tracking
            </p>
            <h1
              className="font-display font-bold text-[#14221B] tracking-tight leading-[1.08]"
              style={{ fontSize: 'clamp(2.3rem, 4.2vw, 3.65rem)', textWrap: 'balance' }}
            >
              Order meals that match your taste and daily goals
            </h1>
            <p className="text-base sm:text-lg text-[#53625A] leading-relaxed max-w-xl">
              Explore curated restaurants, inspect every ingredient and allergen warning before adding to your cart, and automatically log calories and protein from every order.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => onNavigate('menu')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Menu
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate(user ? 'dashboard' : 'register')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#14221B] bg-white border border-[#D9D6C9] hover:bg-[#F2F0E8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user ? 'Open Dashboard' : 'Create Fitness Profile'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] sm:min-h-[380px] rounded-2xl overflow-hidden bg-[#ECE9DF] border border-[#E6E3D8]">
              <img
                src="/src/assets/images/hero_smartbite_spread_1797930888729.jpg"
                alt="Freshly prepared healthy grain bowls, grilled herb chicken, paneer rice bowl, and avocado salad"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 via-black/30 to-transparent flex items-end p-5">
                <p className="text-sm text-white/95 font-medium">
                  Full sample nutrition, ingredient lists, and allergen alerts on all 32 menu items.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 3-column value row below hero */}
        <div className="grid sm:grid-cols-3 gap-6 mt-10 pt-8 border-t border-[#E6E3D8]">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#1D6F42]">
              <UtensilsCrossed className="w-4 h-4" />
              <span className="font-display font-semibold text-[#14221B]">6 partner kitchens</span>
            </div>
            <p className="text-sm text-[#53625A] leading-relaxed">
              South Indian tiffins, North Indian bowls, high-protein grills, salads, and smoothie bars in one place.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#1D6F42]">
              <ShieldCheck className="w-4 h-4" />
              <span className="font-display font-semibold text-[#14221B]">Upfront allergen alerts</span>
            </div>
            <p className="text-sm text-[#53625A] leading-relaxed">
              Save your allergy preferences once and get clear warnings before any conflicting dish enters your cart.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#1D6F42]">
              <Flame className="w-4 h-4" />
              <span className="font-display font-semibold text-[#14221B]">Automatic meal logging</span>
            </div>
            <p className="text-sm text-[#53625A] leading-relaxed">
              Eligible orders update your daily calorie, protein, carb, fat, and fibre progress automatically.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Popular Dishes (3-column clean grid) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-end justify-between gap-4 border-b border-[#E6E3D8] pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14221B]">
              Popular dishes
            </h2>
            <p className="text-sm text-[#53625A] mt-1">
              Customer favorites with transparent ingredients and sample macro counts.
            </p>
          </div>
          <button
            onClick={() => onNavigate('menu')}
            className="text-sm font-semibold text-[#1D6F42] hover:text-[#165834] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all dishes
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {popularFoods.slice(0, 6).map((food) => (
            <FoodCard
              key={food.id}
              food={food}
              userAllergenNames={userAllergenNames}
              isFavourite={favouriteIds.has(food.id)}
              onOpen={onOpenFood}
              onAdd={onAddFood}
              onToggleFavourite={onToggleFavourite}
            />
          ))}
        </div>
      </section>

      {/* Section 3: Featured Restaurants */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-end justify-between gap-4 border-b border-[#E6E3D8] pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14221B]">
              Featured restaurants
            </h2>
            <p className="text-sm text-[#53625A] mt-1">
              Browse kitchens by cuisine, availability, and delivery time.
            </p>
          </div>
          <button
            onClick={() => onNavigate('restaurants')}
            className="text-sm font-semibold text-[#1D6F42] hover:text-[#165834] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            All restaurants
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {restaurants.slice(0, 3).map((rest) => (
            <button
              key={rest.id}
              onClick={() => onOpenRestaurant(rest.id)}
              className="group text-left bg-white border border-[#E6E3D8] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex flex-col"
            >
              <div className="aspect-[16/10] w-full overflow-hidden bg-[#F2F0E8]">
                <DishVisual
                  src={rest.image_url}
                  alt={rest.name}
                  category={rest.category}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4 space-y-1.5 flex-1 flex flex-col">
                <div className="flex items-center justify-between text-xs text-[#53625A]">
                  <span>{rest.category} · {rest.delivery_time_min} min</span>
                  <span className="font-mono tabular-nums text-[#14221B]">
                    {rest.rating.toFixed(1)} ({rest.review_count})
                  </span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#14221B] group-hover:text-[#1D6F42] transition-colors">
                  {rest.name}
                </h3>
                <p className="text-sm text-[#53625A] line-clamp-2 leading-relaxed">
                  {rest.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
