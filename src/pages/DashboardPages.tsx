import { useEffect, useState } from 'react';
import { LogOut, Sparkles, Calculator, Heart, User as UserIcon } from 'lucide-react';
import { apiRequest, formatCurrency, formatGoal, formatOrderStatus } from '../api.ts';
import type {
  Address,
  Allergen,
  AppPage,
  FoodItem,
  NutritionSummary,
  OrderRecord,
  User,
  UserProfile,
} from '../types.ts';
import { CalorieRing, MacroProgressBar, NutritionHistoryChart } from '../components/Charts.tsx';
import { FoodCard } from '../components/FoodCard.tsx';

interface SharedDashProps {
  user: User | null;
  profile: UserProfile | null;
  allergies: Allergen[];
  allAllergens: Allergen[];
  addresses: Address[];
  favouriteIds: Set<number>;
  userAllergenNames: string[];
  onNavigate: (page: AppPage) => void;
  onOpenFood: (id: number) => void;
  onAddFood: (food: FoodItem) => void;
  onToggleFavourite: (foodId: number) => void;
  onRefreshUser: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export function UserDashboardPage(props: SharedDashProps) {
  const { user, profile, favouriteIds, userAllergenNames, onNavigate, onOpenFood, onAddFood, onToggleFavourite } = props;
  const [summary, setSummary] = useState<NutritionSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderRecord[]>([]);
  const [recEngine, setRecEngine] = useState<'rule-based' | 'ai'>('rule-based');
  const [recs, setRecs] = useState<FoodItem[]>([]);
  const [recSummary, setRecSummary] = useState('');
  const [recError, setRecError] = useState('');
  const [recLoading, setRecLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    apiRequest<NutritionSummary>('/api/nutrition/summary').then(setSummary);
    apiRequest<{ orders: OrderRecord[] }>('/api/orders').then((d) =>
      setRecentOrders(d.orders.slice(0, 4)),
    );
    loadRuleBased();
  }, [user]);

  const loadRuleBased = () => {
    setRecEngine('rule-based');
    setRecError('');
    setRecLoading(true);
    apiRequest<{ recommendations: FoodItem[]; summary: string }>(
      '/api/recommendations/rule-based',
    )
      .then((d) => {
        setRecs(d.recommendations);
        setRecSummary(d.summary);
      })
      .finally(() => setRecLoading(false));
  };

  const loadGeminiAi = async () => {
    setRecEngine('ai');
    setRecError('');
    setRecLoading(true);
    try {
      const d = await apiRequest<{ recommendations: FoodItem[]; summary: string }>(
        '/api/recommendations/ai',
        { method: 'POST', body: JSON.stringify({ meal_focus: 'Best next meal for my remaining macros' }) },
      );
      setRecs(d.recommendations);
      setRecSummary(d.summary);
    } catch (err) {
      setRecs([]);
      setRecSummary('');
      setRecError(err instanceof Error ? err.message : 'Unable to fetch Gemini AI recommendations.');
    } finally {
      setRecLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#14221B]">Your dashboard</h1>
        <p className="text-sm text-[#53625A]">Sign in to view your personalized meals, orders, and nutrition progress.</p>
        <button
          onClick={() => onNavigate('login')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D6F42] rounded-lg cursor-pointer"
        >
          Sign in
        </button>
      </div>
    );
  }

  const isFitness = user.role === 'fitness';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Greeting & Quick account nav */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6E3D8] pb-6">
        <div className="space-y-1">
          <p className="text-sm font-medium text-[#1D6F42]">
            {isFitness ? `Fitness Dashboard · ${formatGoal(profile?.fitness_goal)}` : 'Regular User Dashboard'}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#14221B]">
            Welcome back, {user.full_name}
          </h1>
          {isFitness && profile?.weight_kg && profile?.height_cm && (
            <p className="text-xs font-mono tabular-nums text-[#53625A]">
              Weight: {profile.weight_kg} kg · Height: {profile.height_cm} cm · Target: {profile.daily_calorie_target} kcal / {profile.daily_protein_target}g protein
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigate('favourites')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-[#DFDCD0] hover:bg-[#F2F0E8] rounded-lg cursor-pointer"
          >
            <Heart className="w-3.5 h-3.5" /> Favourites
          </button>
          <button
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-[#DFDCD0] hover:bg-[#F2F0E8] rounded-lg cursor-pointer"
          >
            <UserIcon className="w-3.5 h-3.5" /> Profile & Allergies
          </button>
          <button
            onClick={props.onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#B91C1C] bg-white border border-[#DFDCD0] hover:bg-[#FEF2F2] rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign out
          </button>
        </div>
      </div>

      {/* Nutrition Summary Card (highlighted for Fitness users, compact for Regular users) */}
      {summary && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E6E3D8] rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#14221B]">Today’s nutrition</h2>
              <button
                onClick={() => onNavigate('nutrition')}
                className="text-xs font-semibold text-[#1D6F42] hover:underline cursor-pointer"
              >
                Full tracker →
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <CalorieRing consumed={summary.consumed.calories} target={summary.targets.calories} />
              <div className="flex-1 w-full space-y-3.5">
                <MacroProgressBar
                  label="Calories"
                  consumed={summary.consumed.calories}
                  target={summary.targets.calories}
                  unit="kcal"
                />
                <MacroProgressBar
                  label="Protein"
                  consumed={summary.consumed.protein_g}
                  target={summary.targets.protein_g}
                  unit="g"
                  accentColor="#166534"
                />
                <MacroProgressBar
                  label="Carbohydrates"
                  consumed={summary.consumed.carbs_g}
                  target={summary.targets.carbs_g}
                  unit="g"
                  accentColor="#2F7A4D"
                />
                <MacroProgressBar
                  label="Fats"
                  consumed={summary.consumed.fats_g}
                  target={summary.targets.fats_g}
                  unit="g"
                  accentColor="#6F8C5C"
                />
                <MacroProgressBar
                  label="Fibre"
                  consumed={summary.consumed.fibre_g}
                  target={summary.targets.fibre_g}
                  unit="g"
                  accentColor="#4D7C5F"
                />
              </div>
            </div>
            <p className="text-xs text-[#53625A]">{summary.disclaimer}</p>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E6E3D8] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#14221B]">7-day calorie history</h2>
            <NutritionHistoryChart
              data={summary.history}
              calorieTarget={summary.targets.calories}
            />
          </div>
        </div>
      )}

      {/* Recommendations Engine */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6E3D8] pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#14221B]">
              Recommended for you
            </h2>
            <p className="text-sm text-[#53625A]">
              Strictly respects your saved allergies ({userAllergenNames.length ? userAllergenNames.join(', ') : 'none selected'}) and dietary preference.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F2F0E8] rounded-lg shrink-0">
            <button
              onClick={loadRuleBased}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                recEngine === 'rule-based' ? 'bg-white text-[#14221B] shadow-sm' : 'text-[#53625A]'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              Rule-Based Engine
            </button>
            <button
              onClick={loadGeminiAi}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                recEngine === 'ai' ? 'bg-white text-[#14221B] shadow-sm' : 'text-[#53625A]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#1D6F42]" />
              Ask Gemini AI
            </button>
          </div>
        </div>

        {recSummary && (
          <p className="text-sm text-[#1D6F42] bg-[#EDF6F0] border border-[#CFE4D6] rounded-lg px-4 py-2.5">
            <strong>{recEngine === 'ai' ? 'Gemini AI:' : 'Rule-Based Engine:'}</strong> {recSummary}
          </p>
        )}
        {recError && (
          <p className="text-sm text-[#B45309] bg-[#FEF6E7] border border-[#F5D6A1] rounded-lg px-4 py-2.5">
            {recError}
          </p>
        )}

        {recLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 bg-[#F2F0E8] rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {recs.map((food) => (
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
        )}
      </section>

      {/* Recent orders */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#E6E3D8] pb-3">
          <h2 className="font-display text-xl font-bold text-[#14221B]">Recent orders</h2>
          <button
            onClick={() => onNavigate('orders')}
            className="text-xs font-semibold text-[#1D6F42] hover:underline cursor-pointer"
          >
            View all orders →
          </button>
        </div>
        {recentOrders.length === 0 ? (
          <p className="text-sm text-[#53625A]">No orders placed yet. Explore the menu to get started.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {recentOrders.map((o) => (
              <div key={o.id} className="bg-white border border-[#E6E3D8] rounded-xl p-4 flex justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-mono text-xs font-semibold text-[#14221B]">
                    {o.order_code} · {formatOrderStatus(o.order_status)}
                  </div>
                  <div className="text-xs text-[#53625A]">{o.created_at.slice(0, 10)}</div>
                  <div className="font-mono text-xs text-[#1D6F42]">
                    {o.total_calories} kcal · {o.total_protein_g}g protein
                  </div>
                </div>
                <div className="font-mono text-base font-semibold tabular-nums text-[#14221B]">
                  {formatCurrency(o.total_amount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function NutritionPage({ user, profile, onNavigate }: Pick<SharedDashProps, 'user' | 'profile' | 'onNavigate'>) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [summary, setSummary] = useState<NutritionSummary | null>(null);

  // Public Mifflin-St Jeor Calculator
  const [age, setAge] = useState(String(profile?.age || 23));
  const [height, setHeight] = useState(String(profile?.height_cm || 172));
  const [weight, setWeight] = useState(String(profile?.weight_kg || 68));
  const [gender, setGender] = useState(profile?.gender || 'prefer_not_to_say');
  const [goal, setGoal] = useState(profile?.fitness_goal || 'general_fitness');
  const [activity, setActivity] = useState(profile?.activity_level || 'moderate');
  const [calcResult, setCalcResult] = useState<{
    bmr: number;
    tdee: number;
    daily_calorie_target: number;
    daily_protein_target: number;
    daily_carb_target: number;
    daily_fat_target: number;
    daily_fibre_target: number;
    bmi: number;
    bmi_label: string;
    disclaimer: string;
  } | null>(null);

  useEffect(() => {
    if (!user) return;
    apiRequest<NutritionSummary>(`/api/nutrition/summary?date=${date}`).then(setSummary);
  }, [user, date]);

  const runCalc = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<typeof calcResult>('/api/nutrition/calculate', {
      method: 'POST',
      body: JSON.stringify({
        age: Number(age),
        height_cm: Number(height),
        weight_kg: Number(weight),
        gender,
        fitness_goal: goal,
        activity_level: activity,
      }),
    });
    setCalcResult(res);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="border-b border-[#E6E3D8] pb-5">
        <h1 className="font-display text-3xl font-bold text-[#14221B]">Nutrition tracking</h1>
        <p className="text-sm text-[#53625A] mt-1">
          Inspect daily nutrition history from eligible orders and estimate your calorie and protein targets.
        </p>
      </div>

      {user && summary ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E6E3D8] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-bold text-[#14221B]">Daily breakdown</h2>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-3 py-1.5 text-sm font-mono bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg"
              />
            </div>

            <div className="space-y-3.5">
              <MacroProgressBar label="Calories" consumed={summary.consumed.calories} target={summary.targets.calories} unit="kcal" />
              <MacroProgressBar label="Protein" consumed={summary.consumed.protein_g} target={summary.targets.protein_g} unit="g" />
              <MacroProgressBar label="Carbohydrates" consumed={summary.consumed.carbs_g} target={summary.targets.carbs_g} unit="g" accentColor="#2F7A4D" />
              <MacroProgressBar label="Fats" consumed={summary.consumed.fats_g} target={summary.targets.fats_g} unit="g" accentColor="#6F8C5C" />
              <MacroProgressBar label="Fibre" consumed={summary.consumed.fibre_g} target={summary.targets.fibre_g} unit="g" accentColor="#4D7C5F" />
            </div>

            <div className="pt-3 border-t border-[#F0EDE3] space-y-2">
              <h3 className="text-sm font-semibold text-[#14221B]">
                Eligible orders on {date} ({summary.day_logs.length})
              </h3>
              {summary.day_logs.length === 0 ? (
                <p className="text-xs text-[#53625A]">No eligible orders logged on this date.</p>
              ) : (
                summary.day_logs.map((log) => (
                  <div key={log.id} className="flex justify-between text-xs font-mono tabular-nums bg-[#FAF9F5] p-2.5 rounded-lg">
                    <span>{log.order_code}</span>
                    <span>
                      {log.calories} kcal · {log.protein_g}g P · {log.carbs_g}g C · {log.fats_g}g F
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E6E3D8] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#14221B]">Recent history</h2>
            <NutritionHistoryChart data={summary.history} calorieTarget={summary.targets.calories} />
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-[#53625A]">
            Sign in to automatically track calories and protein from every food order.
          </p>
          <button
            onClick={() => onNavigate('login')}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#1D6F42] rounded-lg cursor-pointer"
          >
            Sign in
          </button>
        </div>
      )}

      {/* Mifflin-St Jeor Calculator */}
      <div className="bg-white border border-[#E6E3D8] rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-[#14221B]">
            Daily nutrition target calculator
          </h2>
          <p className="text-xs text-[#53625A] mt-1">
            Uses the Mifflin-St Jeor formula matching SmartBite’s Java NutritionCalculator module.
          </p>
        </div>

        <form onSubmit={runCalc} className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#53625A]">Age</label>
            <input type="number" min={13} max={100} value={age} onChange={(e) => setAge(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#53625A]">Height (cm)</label>
            <input type="number" min={110} max={240} value={height} onChange={(e) => setHeight(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#53625A]">Weight (kg)</label>
            <input type="number" min={30} max={250} value={weight} onChange={(e) => setWeight(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#53625A]">Goal</label>
            <select value={goal} onChange={(e) => setGoal(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg">
              <option value="weight_loss">Weight loss</option>
              <option value="weight_gain">Weight gain</option>
              <option value="muscle_building">Muscle building</option>
              <option value="maintenance">Maintenance</option>
              <option value="general_fitness">General fitness</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#53625A]">Activity</label>
            <select value={activity} onChange={(e) => setActivity(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg">
              <option value="sedentary">Sedentary</option>
              <option value="light">Light</option>
              <option value="moderate">Moderate</option>
              <option value="active">Active</option>
              <option value="very_active">Very active</option>
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer"
          >
            Calculate
          </button>
        </form>

        {calcResult && (
          <div className="grid sm:grid-cols-4 gap-4 pt-3 border-t border-[#F0EDE3]">
            <div className="bg-[#FAF9F5] p-3 rounded-lg border border-[#ECE9DF]">
              <div className="text-xs text-[#53625A]">Suggested calories</div>
              <div className="font-mono text-xl font-bold tabular-nums text-[#14221B]">
                {calcResult.daily_calorie_target} kcal
              </div>
            </div>
            <div className="bg-[#FAF9F5] p-3 rounded-lg border border-[#ECE9DF]">
              <div className="text-xs text-[#53625A]">Protein / Carbs / Fat</div>
              <div className="font-mono text-base font-semibold tabular-nums text-[#1D6F42]">
                {calcResult.daily_protein_target}g / {calcResult.daily_carb_target}g / {calcResult.daily_fat_target}g
              </div>
            </div>
            <div className="bg-[#FAF9F5] p-3 rounded-lg border border-[#ECE9DF]">
              <div className="text-xs text-[#53625A]">BMR / TDEE</div>
              <div className="font-mono text-base font-semibold tabular-nums text-[#14221B]">
                {calcResult.bmr} / {calcResult.tdee} kcal
              </div>
            </div>
            <div className="bg-[#FAF9F5] p-3 rounded-lg border border-[#ECE9DF]">
              <div className="text-xs text-[#53625A]">BMI estimate</div>
              <div className="font-mono text-base font-semibold tabular-nums text-[#14221B]">
                {calcResult.bmi} ({calcResult.bmi_label})
              </div>
            </div>
            <p className="sm:col-span-4 text-xs text-[#53625A]">{calcResult.disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function FavouritesPage({
  user,
  favouriteIds,
  userAllergenNames,
  onNavigate,
  onOpenFood,
  onAddFood,
  onToggleFavourite,
}: Pick<SharedDashProps, 'user' | 'favouriteIds' | 'userAllergenNames' | 'onNavigate' | 'onOpenFood' | 'onAddFood' | 'onToggleFavourite'>) {
  const [items, setItems] = useState<FoodItem[]>([]);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ favourites: FoodItem[] }>('/api/favourites').then((d) =>
      setItems(d.favourites),
    );
  }, [user, favouriteIds]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="border-b border-[#E6E3D8] pb-4">
        <h1 className="font-display text-3xl font-bold text-[#14221B]">Favourite dishes</h1>
      </div>
      {items.length === 0 ? (
        <div className="bg-white border border-[#E6E3D8] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-[#53625A]">Tap the heart icon on any dish to save it here.</p>
          <button
            onClick={() => onNavigate('menu')}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#1D6F42] rounded-lg cursor-pointer"
          >
            Browse menu
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((food) => (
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
      )}
    </div>
  );
}

export function ProfilePage({
  user,
  profile,
  allergies,
  allAllergens,
  addresses,
  onRefreshUser,
  onLogout,
}: Pick<SharedDashProps, 'user' | 'profile' | 'allergies' | 'allAllergens' | 'addresses' | 'onRefreshUser' | 'onLogout'>) {
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [weight, setWeight] = useState(String(profile?.weight_kg || 68));
  const [height, setHeight] = useState(String(profile?.height_cm || 172));
  const [goal, setGoal] = useState(profile?.fitness_goal || 'general_fitness');
  const [dietPref, setDietPref] = useState(profile?.dietary_preference || 'Standard');
  const [calTarget, setCalTarget] = useState(String(profile?.daily_calorie_target || 2000));
  const [proTarget, setProTarget] = useState(String(profile?.daily_protein_target || 80));
  const [algIds, setAlgIds] = useState<number[]>(allergies.map((a) => a.id));
  const [newAddr, setNewAddr] = useState('');
  const [msg, setMsg] = useState('');

  const saveProfile = async (recalc = false) => {
    setMsg('');
    await apiRequest('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({
        full_name: fullName,
        phone,
        weight_kg: Number(weight),
        height_cm: Number(height),
        fitness_goal: goal,
        dietary_preference: dietPref,
        daily_calorie_target: Number(calTarget),
        daily_protein_target: Number(proTarget),
        recalculate_targets: recalc,
      }),
    });
    await apiRequest('/api/allergies', {
      method: 'PUT',
      body: JSON.stringify({ allergen_ids: algIds }),
    });
    await onRefreshUser();
    setMsg(recalc ? 'Profile saved & daily targets recalculated.' : 'Profile and allergy settings saved.');
  };

  const addAddress = async () => {
    if (!newAddr.trim()) return;
    await apiRequest('/api/addresses', {
      method: 'POST',
      body: JSON.stringify({ label: 'Saved Address', street_address: newAddr }),
    });
    setNewAddr('');
    await onRefreshUser();
  };

  const toggleAlg = (id: number) => {
    setAlgIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex items-center justify-between border-b border-[#E6E3D8] pb-4">
        <h1 className="font-display text-3xl font-bold text-[#14221B]">Profile & allergies</h1>
        <button
          onClick={onLogout}
          className="px-4 py-2 text-xs font-semibold text-[#B91C1C] bg-white border border-[#DFDCD0] rounded-lg hover:bg-[#FEF2F2] cursor-pointer"
        >
          Sign out
        </button>
      </div>

      <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold">Full name</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Weight (kg)</label>
            <input type="number" value={weight} onChange={(e) => setWeight(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Height (cm)</label>
            <input type="number" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Fitness goal</label>
            <select value={goal} onChange={(e) => setGoal(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg">
              <option value="weight_loss">Weight loss</option>
              <option value="weight_gain">Weight gain</option>
              <option value="muscle_building">Muscle building</option>
              <option value="maintenance">Weight maintenance</option>
              <option value="general_fitness">General fitness</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Dietary preference</label>
            <select value={dietPref} onChange={(e) => setDietPref(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg">
              <option value="Standard">No restriction</option>
              <option value="Vegetarian">Vegetarian</option>
              <option value="Vegan">Vegan</option>
              <option value="Eggetarian">Eggetarian</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Daily calorie target (kcal)</label>
            <input type="number" value={calTarget} onChange={(e) => setCalTarget(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Daily protein target (g)</label>
            <input type="number" value={proTarget} onChange={(e) => setProTarget(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-[#F0EDE3]">
          <h2 className="text-sm font-semibold text-[#14221B]">Saved allergies (warnings enforced everywhere)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {allAllergens.map((alg) => (
              <label
                key={alg.id}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer ${
                  algIds.includes(alg.id) ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] font-semibold' : 'bg-[#FAF9F5] border-[#E6E3D8]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={algIds.includes(alg.id)}
                  onChange={() => toggleAlg(alg.id)}
                  className="accent-[#B91C1C]"
                />
                <span>{alg.name}</span>
              </label>
            ))}
          </div>
        </div>

        {msg && <p className="text-xs text-[#1D6F42] font-medium">{msg}</p>}

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => saveProfile(false)}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer"
          >
            Save changes
          </button>
          <button
            onClick={() => saveProfile(true)}
            className="px-5 py-2.5 text-sm font-semibold text-[#14221B] bg-[#F2F0E8] hover:bg-[#E6E3D8] rounded-lg cursor-pointer"
          >
            Save & recalculate targets
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#14221B]">Saved addresses</h2>
        <div className="space-y-2">
          {addresses.map((a) => (
            <div key={a.id} className="text-sm p-3 bg-[#FAF9F5] border border-[#ECE9DF] rounded-lg">
              <strong>{a.label}:</strong> {a.street_address}, {a.city} - {a.postal_code}
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={newAddr}
            onChange={(e) => setNewAddr(e.target.value)}
            placeholder="Add new delivery address..."
            className="flex-1 px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg"
          />
          <button
            onClick={addAddress}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#1D6F42] rounded-lg cursor-pointer"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
