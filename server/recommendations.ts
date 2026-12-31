import { GoogleGenAI } from '@google/genai';

export interface CandidateFood {
  id: number;
  name: string;
  restaurant_name: string;
  category_name: string;
  description: string;
  price: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  fibre_g: number;
  diet_type: string;
  image_url: string;
  rating: number;
  allergens: string[];
  secondary_tags: string;
}

export interface RecommendationContext {
  fitnessGoal: string;
  dietaryPreference: string;
  foodPreference: string;
  remainingCalories: number;
  remainingProtein: number;
  dailyCalorieTarget: number;
  dailyProteinTarget: number;
  userAllergens: string[];
  recentFoodIds: number[];
  mealFocus?: string;
}

export interface RecommendedDish extends CandidateFood {
  match_reason: string;
  fit_label: string;
}

function isDietCompatible(dietType: string, pref: string): boolean {
  const p = (pref || '').toLowerCase();
  if (!p || p === 'all' || p === 'standard' || p === 'no restriction') return true;
  if (p.includes('vegan')) return dietType === 'vegan';
  if (p.includes('veg') && !p.includes('non')) {
    return dietType === 'veg' || dietType === 'vegan';
  }
  if (p.includes('egg')) {
    return dietType === 'veg' || dietType === 'vegan' || dietType === 'eggetarian';
  }
  return true;
}

export function filterSafeCandidates(
  allFoods: CandidateFood[],
  ctx: RecommendationContext,
): CandidateFood[] {
  const blocked = new Set(ctx.userAllergens.map((a) => a.toLowerCase()));
  return allFoods.filter((f) => {
    // Hard safety rule: never recommend a dish containing any selected allergen
    const hasAllergen = f.allergens.some((a) => blocked.has(a.toLowerCase()));
    if (hasAllergen) return false;
    if (!isDietCompatible(f.diet_type, ctx.dietaryPreference)) return false;
    return true;
  });
}

export function getRuleBasedRecommendations(
  allFoods: CandidateFood[],
  ctx: RecommendationContext,
  limit = 6,
): RecommendedDish[] {
  const safe = filterSafeCandidates(allFoods, ctx);
  const goal = ctx.fitnessGoal || 'general_fitness';
  const remainingCal = Math.max(250, ctx.remainingCalories);
  const recentSet = new Set(ctx.recentFoodIds);

  const scored = safe.map((food) => {
    let score = 0;
    const reasons: string[] = [];

    const proteinDensity = food.calories > 0 ? (food.protein_g * 4) / food.calories : 0;

    if (goal === 'muscle_building') {
      score += food.protein_g * 2.1 + proteinDensity * 40;
      if (food.protein_g >= 25) reasons.push(`High protein (${food.protein_g}g) for muscle recovery`);
    } else if (goal === 'weight_loss') {
      score += Math.max(0, 500 - food.calories) * 0.12 + food.fibre_g * 3 + food.protein_g * 1.1;
      if (food.calories <= 380) reasons.push(`Portion-aware at ${food.calories} kcal`);
      if (food.fibre_g >= 6) reasons.push(`Filling fibre (${food.fibre_g}g)`);
    } else if (goal === 'weight_gain') {
      score += food.calories * 0.08 + food.protein_g * 1.5;
      if (food.calories >= 420) reasons.push(`Calorie-dense (${food.calories} kcal) for steady gain`);
    } else {
      score += food.protein_g * 1.2 + food.fibre_g * 2.5 - Math.abs(food.calories - 400) * 0.05;
      reasons.push(`Balanced macro profile (${food.calories} kcal · ${food.protein_g}g protein)`);
    }

    if (food.calories <= remainingCal) {
      score += 18;
      if (reasons.length < 2) reasons.push(`Fits remaining allowance (${Math.round(remainingCal)} kcal)`);
    } else {
      score -= 10;
    }

    if (ctx.remainingProtein > 0 && food.protein_g >= 20) {
      score += 10;
    }

    if (ctx.foodPreference && ctx.foodPreference !== 'All') {
      const pref = ctx.foodPreference.toLowerCase();
      if (
        food.category_name.toLowerCase().includes(pref) ||
        food.secondary_tags.toLowerCase().includes(pref)
      ) {
        score += 12;
        reasons.push(`Matches your ${ctx.foodPreference} preference`);
      }
    }

    if (recentSet.has(food.id)) {
      score += 5; // slight familiarity boost while keeping variety
    }

    score += food.rating * 3;

    let fit_label = 'Balanced Choice';
    if (proteinDensity >= 0.28 || food.protein_g >= 28) fit_label = 'High Protein';
    else if (food.calories <= 310) fit_label = 'Light Option';
    else if (food.fibre_g >= 8) fit_label = 'High Fibre';

    return {
      ...food,
      score,
      fit_label,
      match_reason:
        reasons.slice(0, 2).join(' · ') ||
        `${food.calories} kcal with ${food.protein_g}g protein and zero conflicting allergens.`,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(({ score: _s, ...rest }) => rest);
}

export async function getGeminiRecommendations(
  allFoods: CandidateFood[],
  ctx: RecommendationContext,
  limit = 4,
): Promise<{ recommendations: RecommendedDish[]; summary: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }

  // Strictly enforce allergen and diet filtering BEFORE sending candidates to Gemini
  const safe = filterSafeCandidates(allFoods, ctx);
  if (safe.length === 0) {
    return {
      recommendations: [],
      summary: 'No menu items match all of your active dietary and allergen restrictions.',
    };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const catalog = safe.map((f) => ({
    id: f.id,
    name: f.name,
    restaurant: f.restaurant_name,
    category: f.category_name,
    diet: f.diet_type,
    kcal: f.calories,
    protein_g: f.protein_g,
    carbs_g: f.carbs_g,
    fats_g: f.fats_g,
    fibre_g: f.fibre_g,
    price: f.price,
  }));

  const prompt = `Select up to ${limit} best food items ONLY from the provided safe menu catalog JSON below.
Never invent dishes or IDs not in the catalog.
User context:
- Fitness goal: ${ctx.fitnessGoal}
- Remaining daily calories today: ${ctx.remainingCalories} kcal (target ${ctx.dailyCalorieTarget} kcal)
- Remaining daily protein today: ${ctx.remainingProtein} g (target ${ctx.dailyProteinTarget} g)
- Dietary preference: ${ctx.dietaryPreference || 'Standard'}
- Food preference: ${ctx.foodPreference || 'All'}
- Meal focus request: ${ctx.mealFocus || 'Best next meal'}
- Excluded allergens (already removed): ${ctx.userAllergens.join(', ') || 'None'}

Safe catalog:
${JSON.stringify(catalog)}

Return a concise JSON object with:
- summary: 1-2 friendly, practical sentences explaining the plan (no medical claims).
- picks: array of { id: number, fit_label: string (2 words max), match_reason: string (1 short sentence referencing exact kcal/protein numbers) }.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You are SmartBite’s meal recommendation assistant. Give practical, non-medical nutrition suggestions grounded strictly in the provided menu catalog numbers.',
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          picks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'integer' },
                fit_label: { type: 'string' },
                match_reason: { type: 'string' },
              },
              required: ['id', 'fit_label', 'match_reason'],
            },
          },
        },
        required: ['summary', 'picks'],
      },
    },
  });

  const raw = interaction.output_text?.trim() || '{}';
  const parsed = JSON.parse(raw) as {
    summary?: string;
    picks?: Array<{ id: number; fit_label: string; match_reason: string }>;
  };

  const safeMap = new Map(safe.map((f) => [f.id, f]));
  const recommendations: RecommendedDish[] = [];
  for (const pick of parsed.picks || []) {
    const item = safeMap.get(pick.id);
    if (!item || recommendations.some((r) => r.id === item.id)) continue;
    recommendations.push({
      ...item,
      fit_label: pick.fit_label || 'Smart Pick',
      match_reason: pick.match_reason || `${item.calories} kcal · ${item.protein_g}g protein`,
    });
  }

  return {
    recommendations,
    summary:
      parsed.summary ||
      'Recommended selections aligned to your remaining allowance and dietary preferences.',
  };
}
