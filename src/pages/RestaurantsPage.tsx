import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, MapPin, Phone, Search, Star } from 'lucide-react';
import { apiRequest } from '../api.ts';
import type { FoodItem, Restaurant, Review, User } from '../types.ts';
import { DishVisual } from '../components/DishVisual.tsx';
import { FoodCard } from '../components/FoodCard.tsx';

interface RestaurantsPageProps {
  selectedRestaurantId: number | null;
  user: User | null;
  favouriteIds: Set<number>;
  userAllergenNames: string[];
  onSelectRestaurant: (id: number | null) => void;
  onOpenFood: (id: number) => void;
  onAddFood: (food: FoodItem) => void;
  onToggleFavourite: (foodId: number) => void;
  onRequireLogin: () => void;
}

export function RestaurantsPage({
  selectedRestaurantId,
  user,
  favouriteIds,
  userAllergenNames,
  onSelectRestaurant,
  onOpenFood,
  onAddFood,
  onToggleFavourite,
  onRequireLogin,
}: RestaurantsPageProps) {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [availability, setAvailability] = useState<'all' | 'open' | 'closed'>('all');
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<{
    restaurant: Restaurant;
    menu: FoodItem[];
    reviews: Review[];
  } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category !== 'All') params.set('category', category);
    if (availability !== 'all') params.set('availability', availability);
    apiRequest<{ restaurants: Restaurant[] }>(`/api/restaurants?${params.toString()}`)
      .then((d) => setRestaurants(d.restaurants))
      .finally(() => setLoading(false));
  }, [search, category, availability]);

  const loadDetail = (id: number) => {
    apiRequest<{ restaurant: Restaurant; menu: FoodItem[]; reviews: Review[] }>(
      `/api/restaurants/${id}`,
    ).then(setDetail);
  };

  useEffect(() => {
    if (selectedRestaurantId) {
      loadDetail(selectedRestaurantId);
    } else {
      setDetail(null);
    }
  }, [selectedRestaurantId]);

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
          restaurant_id: detail.restaurant.id,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      setReviewComment('');
      setReviewMsg('Thank you! Your review has been published.');
      loadDetail(detail.restaurant.id);
    } catch (err) {
      setReviewMsg(err instanceof Error ? err.message : 'Unable to submit review.');
    }
  };

  if (selectedRestaurantId && detail) {
    const r = detail.restaurant;
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        <button
          onClick={() => onSelectRestaurant(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#53625A] hover:text-[#14221B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to restaurants
        </button>

        <div className="grid lg:grid-cols-12 gap-8 items-stretch bg-white border border-[#E6E3D8] rounded-2xl overflow-hidden">
          <div className="lg:col-span-5 min-h-[260px] bg-[#F2F0E8]">
            <DishVisual src={r.image_url} alt={r.name} category={r.category} />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#53625A]">
              <span>{r.category}</span>
              <span aria-hidden="true">·</span>
              <span className={r.is_available === 1 ? 'text-[#15803D] font-semibold' : 'text-[#B91C1C] font-semibold'}>
                {r.is_available === 1 ? 'Open now' : 'Currently unavailable'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#14221B]">
                {r.rating.toFixed(1)} rating ({r.review_count} reviews)
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold text-[#14221B]">{r.name}</h1>
            <p className="text-sm sm:text-base text-[#53625A] leading-relaxed">{r.description}</p>
            <div className="grid sm:grid-cols-2 gap-3 pt-2 text-sm text-[#53625A]">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#1D6F42] shrink-0" />
                <span>{r.address}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#1D6F42] shrink-0" />
                <span className="font-mono tabular-nums">{r.contact_phone}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#1D6F42] shrink-0" />
                <span>{r.opening_hours}</span>
              </div>
              <div className="text-[#14221B] font-medium">
                Estimated delivery: {r.delivery_time_min} min
              </div>
            </div>
          </div>
        </div>

        <section className="space-y-5">
          <h2 className="font-display text-2xl font-bold text-[#14221B]">
            Menu ({detail.menu.length} items)
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {detail.menu.map((food) => (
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

        <section className="grid lg:grid-cols-12 gap-8 pt-6 border-t border-[#E6E3D8]">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#14221B]">
              Guest reviews ({detail.reviews.length})
            </h2>
            {detail.reviews.length === 0 ? (
              <p className="text-sm text-[#53625A]">No reviews yet. Be the first to rate this kitchen.</p>
            ) : (
              <div className="space-y-3">
                {detail.reviews.map((rv) => (
                  <div key={rv.id} className="bg-white border border-[#E6E3D8] rounded-xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#14221B]">{rv.author_name}</span>
                      <span className="font-mono tabular-nums text-[#1D6F42]">
                        {rv.rating}/5 {rv.food_name ? `· ${rv.food_name}` : ''}
                      </span>
                    </div>
                    <p className="text-sm text-[#53625A] leading-relaxed">{rv.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={submitReview} className="lg:col-span-5 bg-white border border-[#E6E3D8] rounded-xl p-5 space-y-4 h-fit">
            <h3 className="font-display text-lg font-semibold text-[#14221B]">Write a review</h3>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => setReviewRating(n)}
                  className={`p-1.5 cursor-pointer ${n <= reviewRating ? 'text-[#D97706]' : 'text-[#D6D3C7]'}`}
                  aria-label={`Rate ${n} stars`}
                >
                  <Star className="w-5 h-5" fill={n <= reviewRating ? 'currentColor' : 'none'} />
                </button>
              ))}
              <span className="ml-2 text-xs font-mono tabular-nums text-[#53625A]">{reviewRating}/5</span>
            </div>
            <textarea
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              rows={3}
              required
              placeholder="Share feedback about freshness, portion size, or packaging..."
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
            />
            {reviewMsg && <p className="text-xs text-[#1D6F42]">{reviewMsg}</p>}
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer"
            >
              {user ? 'Submit review' : 'Sign in to review'}
            </button>
          </form>
        </section>
      </div>
    );
  }

  const categories = ['All', 'Healthy Meals', 'North Indian', 'South Indian', 'Non-Vegetarian', 'Beverages', 'Fast Food'];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2 border-b border-[#E6E3D8] pb-6">
        <h1 className="font-display text-3xl font-bold text-[#14221B]">Restaurants</h1>
        <p className="text-sm text-[#53625A]">
          Browse partner kitchens, check live availability, and inspect full nutrition menus.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="w-4 h-4 text-[#53625A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search restaurants or areas..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#F2F0E8] rounded-lg">
            {(['all', 'open', 'closed'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setAvailability(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  availability === st ? 'bg-white text-[#14221B] shadow-sm' : 'text-[#53625A] hover:text-[#14221B]'
                }`}
              >
                {st === 'all' ? 'All' : st === 'open' ? 'Open Now' : 'Unavailable'}
              </button>
            ))}
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg text-[#14221B] focus:outline-none focus:border-[#1D6F42]"
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 bg-[#F2F0E8] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="bg-white border border-[#E6E3D8] rounded-xl p-12 text-center space-y-2">
          <p className="font-display text-lg font-semibold text-[#14221B]">No restaurants found</p>
          <p className="text-sm text-[#53625A]">Try adjusting your search term or availability filter.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {restaurants.map((rest) => (
            <button
              key={rest.id}
              onClick={() => onSelectRestaurant(rest.id)}
              className="group text-left bg-white border border-[#E6E3D8] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer flex flex-col"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F2F0E8]">
                <DishVisual
                  src={rest.image_url}
                  alt={rest.name}
                  category={rest.category}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                {rest.is_available !== 1 && (
                  <div className="absolute inset-0 bg-[#14221B]/60 flex items-center justify-center">
                    <span className="text-xs font-semibold text-white bg-[#14221B]/85 px-3 py-1 rounded-md">
                      Temporarily unavailable
                    </span>
                  </div>
                )}
              </div>
              <div className="p-5 space-y-2 flex-1 flex flex-col">
                <div className="flex items-center justify-between text-xs text-[#53625A]">
                  <span>{rest.category} · {rest.dish_count ?? 0} dishes</span>
                  <span className="font-mono tabular-nums text-[#14221B]">
                    {rest.rating.toFixed(1)} ({rest.review_count})
                  </span>
                </div>
                <h2 className="font-display text-xl font-semibold text-[#14221B] group-hover:text-[#1D6F42] transition-colors">
                  {rest.name}
                </h2>
                <p className="text-sm text-[#53625A] line-clamp-2 leading-relaxed">
                  {rest.description}
                </p>
                <div className="mt-auto pt-3 border-t border-[#F0EDE3] flex items-center justify-between text-xs text-[#53625A]">
                  <span className="truncate pr-2">{rest.address}</span>
                  <span className="shrink-0 font-medium text-[#14221B]">{rest.delivery_time_min} min</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
