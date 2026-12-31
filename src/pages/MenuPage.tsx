import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Heart,
  Search,
  Star,
} from 'lucide-react';
import { apiRequest, dietLabel, formatCurrency } from '../api.ts';
import type {
  FoodCategory,
  FoodCustomization,
  FoodItem,
  Review,
  User,
} from '../types.ts';
import { DishVisual } from '../components/DishVisual.tsx';
import { FoodCard } from '../components/FoodCard.tsx';

interface MenuPageProps {
  selectedFoodId: number | null;
  categories: FoodCategory[];
  user: User | null;
  favouriteIds: Set<number>;
  userAllergenNames: string[];
  onSelectFood: (id: number | null) => void;
  onAddFood: (food: FoodItem, quantity?: number, customizationIds?: number[]) => void;
  onToggleFavourite: (foodId: number) => void;
  onRequireLogin: () => void;
}

export function MenuPage({
  selectedFoodId,
  categories,
  user,
  favouriteIds,
  userAllergenNames,
  onSelectFood,
  onAddFood,
  onToggleFavourite,
  onRequireLogin,
}: MenuPageProps) {
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [diet, setDiet] = useState('all');
  const [sort, setSort] = useState('popular');
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<{
    food: FoodItem;
    reviews: Review[];
    customizations: FoodCustomization[];
  } | null>(null);
  const [qty, setQty] = useState(1);
  const [selectedCustIds, setSelectedCustIds] = useState<number[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category !== 'All') params.set('category', category);
    if (diet !== 'all') params.set('diet', diet);
    if (sort) params.set('sort', sort);
    apiRequest<{ foods: FoodItem[] }>(`/api/foods?${params.toString()}`)
      .then((d) => setFoods(d.foods))
      .finally(() => setLoading(false));
  }, [search, category, diet, sort]);

  const loadDetail = (id: number) => {
    apiRequest<{
      food: FoodItem;
      reviews: Review[];
      customizations: FoodCustomization[];
    }>(`/api/foods/${id}`).then((d) => {
      setDetail(d);
      setQty(1);
      setSelectedCustIds([]);
    });
  };

  useEffect(() => {
    if (selectedFoodId) loadDetail(selectedFoodId);
    else setDetail(null);
  }, [selectedFoodId]);

  const toggleCust = (id: number) => {
    setSelectedCustIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin();
      return;
    }
    if (!detail) return;
    setReviewMsg('');
    try {
      await apiRequest('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          food_id: detail.food.id,
          restaurant_id: detail.food.restaurant_id,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      setReviewComment('');
      setReviewMsg('Review saved. Thank you for sharing.');
      loadDetail(detail.food.id);
    } catch (err) {
      setReviewMsg(err instanceof Error ? err.message : 'Unable to save review.');
    }
  };

  if (selectedFoodId && detail) {
    const f = detail.food;
    const conflicts = f.allergens
      .map((a) => a.name)
      .filter((name) =>
        userAllergenNames.some((u) => u.toLowerCase() === name.toLowerCase()),
      );
    const chosenCust = detail.customizations.filter((c) => selectedCustIds.includes(c.id));
    const extraPrice = chosenCust.reduce((s, c) => s + Number(c.extra_price), 0);
    const extraCal = chosenCust.reduce((s, c) => s + Number(c.extra_calories), 0);
    const extraPro = chosenCust.reduce((s, c) => s + Number(c.extra_protein_g), 0);
    const unavailable = f.is_available !== 1 || f.restaurant_available !== 1;

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        <button
          onClick={() => onSelectFood(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#53625A] hover:text-[#14221B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to menu
        </button>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Sticky Media & Nutrition Table */}
          <div className="lg:col-span-6 space-y-6">
            <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#F2F0E8] border border-[#E6E3D8]">
              <DishVisual src={f.image_url} alt={f.name} category={f.category_name} />
            </div>

            <div className="bg-white border border-[#E6E3D8] rounded-xl p-5 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-[#14221B]">
                  Nutrition facts
                </h2>
                <span className="text-xs text-[#53625A]">
                  Per serving ({f.serving_size}) · Sample data
                </span>
              </div>
              <div className="grid grid-cols-5 gap-3 text-center pt-1">
                {[
                  { label: 'Calories', val: `${Math.max(0, f.calories + extraCal)}`, unit: 'kcal' },
                  { label: 'Protein', val: `${Math.max(0, f.protein_g + extraPro)}`, unit: 'g' },
                  { label: 'Carbs', val: `${f.carbs_g}`, unit: 'g' },
                  { label: 'Fats', val: `${f.fats_g}`, unit: 'g' },
                  { label: 'Fibre', val: `${f.fibre_g}`, unit: 'g' },
                ].map((m) => (
                  <div key={m.label} className="bg-[#FAF9F5] border border-[#ECE9DF] rounded-lg py-3 px-1">
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#14221B]">
                      {m.val}
                    </div>
                    <div className="text-[11px] text-[#53625A]">
                      {m.label} ({m.unit})
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#53625A]">
                Sample nutritional values are informational estimates and can be updated by administrators. Not a medical prescription.
              </p>
            </div>
          </div>

          {/* Right: Purchase & Ingredient Module */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between text-xs text-[#53625A]">
                <span>
                  {f.restaurant_name} · {f.category_name} · {dietLabel(f.diet_type)}
                </span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#14221B]">
                  <Clock className="w-3.5 h-3.5 text-[#1D6F42]" /> {f.prep_time_min} min
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-3xl font-bold text-[#14221B]">{f.name}</h1>
                <p className="text-sm sm:text-base text-[#53625A] leading-relaxed">{f.description}</p>
              </div>

              {conflicts.length > 0 && (
                <div className="flex items-start gap-2.5 p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-sm text-[#B91C1C]">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <strong>Allergy alert:</strong> Contains {conflicts.join(', ')}, which matches your saved allergy preferences.
                  </div>
                </div>
              )}

              {f.allergens.length > 0 && (
                <div className="text-xs text-[#53625A]">
                  <strong className="text-[#14221B]">Declared allergens:</strong>{' '}
                  {f.allergens.map((a) => a.name).join(', ')}
                </div>
              )}

              {/* Customizations */}
              {detail.customizations.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-[#F0EDE3]">
                  <h3 className="text-sm font-semibold text-[#14221B]">Optional customizations</h3>
                  <div className="space-y-2">
                    {detail.customizations.map((c) => {
                      const active = selectedCustIds.includes(c.id);
                      return (
                        <label
                          key={c.id}
                          className={`flex items-center justify-between p-3 rounded-lg border text-sm cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#EDF6F0] border-[#1D6F42]'
                              : 'bg-[#FAF9F5] border-[#E6E3D8] hover:border-[#CFCBC0]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 text-[#14221B]">
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() => toggleCust(c.id)}
                              className="accent-[#1D6F42]"
                            />
                            <span>{c.label}</span>
                          </span>
                          <span className="font-mono text-xs tabular-nums text-[#53625A]">
                            {c.extra_calories !== 0
                              ? `${c.extra_calories > 0 ? '+' : ''}${c.extra_calories} kcal · `
                              : ''}
                            {c.extra_price > 0 ? `+${formatCurrency(c.extra_price)}` : 'Free'}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity & Add */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#F0EDE3]">
                <div>
                  <div className="text-xs text-[#53625A]">Total price</div>
                  <div className="font-mono text-2xl font-semibold tabular-nums text-[#14221B]">
                    {formatCurrency((f.price + extraPrice) * qty)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center border border-[#DFDCD0] rounded-lg bg-[#FAF9F5]">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="px-3 py-2 text-sm font-semibold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="px-3 font-mono text-sm tabular-nums">{qty}</span>
                    <button
                      onClick={() => setQty((q) => Math.min(20, q + 1))}
                      className="px-3 py-2 text-sm font-semibold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => onToggleFavourite(f.id)}
                    className={`p-2.5 border rounded-lg cursor-pointer ${
                      favouriteIds.has(f.id)
                        ? 'text-[#B91C1C] border-[#FECACA] bg-[#FEF2F2]'
                        : 'text-[#53625A] border-[#DFDCD0] hover:bg-[#F2F0E8]'
                    }`}
                    aria-label="Toggle favourite"
                  >
                    <Heart className="w-4 h-4" fill={favouriteIds.has(f.id) ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    disabled={unavailable}
                    onClick={() => onAddFood(f, qty, selectedCustIds)}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] disabled:bg-[#9CA39F] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {unavailable ? 'Unavailable' : 'Add to cart'}
                  </button>
                </div>
              </div>
            </div>

            {/* Ingredients list */}
            <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#14221B]">
                Ingredients ({f.ingredients?.length || 0})
              </h2>
              <div className="divide-y divide-[#F0EDE3]">
                {(f.ingredients || []).map((ing) => (
                  <div key={ing.id} className="py-2.5 flex items-start justify-between gap-4 text-sm">
                    <div>
                      <div className="font-medium text-[#14221B]">{ing.name}</div>
                      <div className="text-xs text-[#53625A]">
                        {ing.category} · {ing.ingredient_type}
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums text-[#53625A] shrink-0">
                      {ing.calories_per_100g} kcal / 100g
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Dish reviews */}
        <section className="grid lg:grid-cols-12 gap-8 pt-6 border-t border-[#E6E3D8]">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-xl font-bold text-[#14221B]">
              Dish reviews ({detail.reviews.length})
            </h2>
            {detail.reviews.length === 0 ? (
              <p className="text-sm text-[#53625A]">No dish reviews yet.</p>
            ) : (
              detail.reviews.map((rv) => (
                <div key={rv.id} className="bg-white border border-[#E6E3D8] rounded-xl p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#14221B]">{rv.author_name}</span>
                    <span className="font-mono tabular-nums text-[#1D6F42]">{rv.rating}/5</span>
                  </div>
                  <p className="text-sm text-[#53625A]">{rv.comment}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={submitReview} className="lg:col-span-5 bg-white border border-[#E6E3D8] rounded-xl p-5 space-y-3 h-fit">
            <h3 className="font-display text-lg font-semibold text-[#14221B]">Rate this dish</h3>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => setReviewRating(n)}
                  className={`p-1 cursor-pointer ${n <= reviewRating ? 'text-[#D97706]' : 'text-[#D6D3C7]'}`}
                >
                  <Star className="w-5 h-5" fill={n <= reviewRating ? 'currentColor' : 'none'} />
                </button>
              ))}
            </div>
            <textarea
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              required
              rows={3}
              placeholder="How was the flavor, texture, and portion size?"
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
            />
            {reviewMsg && <p className="text-xs text-[#1D6F42]">{reviewMsg}</p>}
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer"
            >
              {user ? 'Post review' : 'Sign in to review'}
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-7">
      <div className="space-y-2 border-b border-[#E6E3D8] pb-6">
        <h1 className="font-display text-3xl font-bold text-[#14221B]">Food Menu</h1>
        <p className="text-sm text-[#53625A]">
          32 curated dishes across 15 categories with full ingredient lists and allergen checks.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative w-full md:max-w-sm">
            <Search className="w-4 h-4 text-[#53625A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes, ingredients, or kitchens..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#F2F0E8] rounded-lg">
              {[
                { id: 'all', label: 'All' },
                { id: 'veg', label: 'Veg' },
                { id: 'vegan', label: 'Vegan' },
                { id: 'eggetarian', label: 'Egg' },
                { id: 'non_veg', label: 'Non-Veg' },
              ].map((d) => (
                <button
                  key={d.id}
                  onClick={() => setDiet(d.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    diet === d.id
                      ? 'bg-white text-[#14221B] shadow-sm'
                      : 'text-[#53625A] hover:text-[#14221B]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg text-[#14221B] focus:outline-none focus:border-[#1D6F42]"
            >
              <option value="popular">Sort: Popular</option>
              <option value="protein_desc">Highest Protein</option>
              <option value="calories_asc">Lowest Calories</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Scrollable horizontal category buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setCategory('All')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              category === 'All'
                ? 'bg-[#1D6F42] text-white'
                : 'bg-white border border-[#E6E3D8] text-[#53625A] hover:text-[#14221B]'
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.name)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                category === c.name
                  ? 'bg-[#1D6F42] text-white'
                  : 'bg-white border border-[#E6E3D8] text-[#53625A] hover:text-[#14221B]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-80 bg-[#F2F0E8] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : foods.length === 0 ? (
        <div className="bg-white border border-[#E6E3D8] rounded-xl p-12 text-center space-y-2">
          <p className="font-display text-lg font-semibold text-[#14221B]">No dishes match your filters</p>
          <p className="text-sm text-[#53625A]">Try clearing your search term or selecting All Categories.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {foods.map((food) => (
            <FoodCard
              key={food.id}
              food={food}
              userAllergenNames={userAllergenNames}
              isFavourite={favouriteIds.has(food.id)}
              onOpen={onSelectFood}
              onAdd={onAddFood}
              onToggleFavourite={onToggleFavourite}
            />
          ))}
        </div>
      )}
    </div>
  );
}
