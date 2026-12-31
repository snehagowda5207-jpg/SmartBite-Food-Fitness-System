import { AlertTriangle, Heart, Plus } from 'lucide-react';
import type { FoodItem } from '../types.ts';
import { dietLabel, formatCurrency } from '../api.ts';
import { DishVisual } from './DishVisual.tsx';

interface FoodCardProps {
  food: FoodItem;
  userAllergenNames: string[];
  isFavourite: boolean;
  onOpen: (foodId: number) => void;
  onAdd: (food: FoodItem) => void;
  onToggleFavourite: (foodId: number) => void;
}

export function FoodCard({
  food,
  userAllergenNames,
  isFavourite,
  onOpen,
  onAdd,
  onToggleFavourite,
}: FoodCardProps) {
  const conflicts = food.allergens
    .map((a) => a.name)
    .filter((name) =>
      userAllergenNames.some((u) => u.toLowerCase() === name.toLowerCase()),
    );

  const unavailable = food.is_available !== 1 || food.restaurant_available !== 1;

  return (
    <article className="group flex flex-col bg-white border border-[#E6E3D8] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <button
        onClick={() => onOpen(food.id)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2F0E8] cursor-pointer text-left"
      >
        <DishVisual
          src={food.image_url}
          alt={food.name}
          category={food.category_name}
          dietType={food.diet_type}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {unavailable && (
          <div className="absolute inset-0 bg-[#14221B]/60 flex items-center justify-center">
            <span className="text-xs font-semibold text-white tracking-wide px-3 py-1 bg-[#14221B]/80 rounded-md">
              Currently unavailable
            </span>
          </div>
        )}
      </button>

      <div className="p-4 flex flex-col flex-1 gap-2">
        {/* Quiet single-line unboxed metadata */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#53625A]">
          <span className="truncate">
            {food.restaurant_name} · {dietLabel(food.diet_type)}
          </span>
          <span className="font-mono tabular-nums shrink-0 text-[#14221B]">
            {food.rating.toFixed(1)}
          </span>
        </div>

        <button
          onClick={() => onOpen(food.id)}
          className="text-left font-display text-[17px] font-semibold text-[#14221B] leading-snug hover:text-[#1D6F42] transition-colors cursor-pointer"
        >
          {food.name}
        </button>

        {/* Nutrition summary line (unboxed, tabular) */}
        <p className="font-mono text-xs tabular-nums text-[#53625A]">
          {food.calories} kcal · {food.protein_g}g protein · {food.carbs_g}g carbs
        </p>

        {food.match_reason && (
          <p className="text-xs text-[#1D6F42] leading-snug">
            {food.match_reason}
          </p>
        )}

        {conflicts.length > 0 && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Contains: {conflicts.join(', ')}</span>
          </div>
        )}

        <div className="mt-auto pt-3 flex items-center justify-between gap-2 border-t border-[#F0EDE3]">
          <span className="font-mono text-base font-semibold tabular-nums text-[#14221B]">
            {formatCurrency(food.price)}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onToggleFavourite(food.id)}
              aria-label={isFavourite ? 'Remove from favourites' : 'Add to favourites'}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                isFavourite
                  ? 'text-[#B91C1C] bg-[#FEF2F2]'
                  : 'text-[#53625A] hover:bg-[#F2F0E8]'
              }`}
            >
              <Heart className="w-4 h-4" fill={isFavourite ? 'currentColor' : 'none'} />
            </button>
            <button
              disabled={unavailable}
              onClick={() => onAdd(food)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] disabled:bg-[#9CA39F] disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
