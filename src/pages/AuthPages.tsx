import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiRequest, setAuthToken } from '../api.ts';
import type { Allergen, AppPage } from '../types.ts';

interface AuthSuccess {
  token?: string;
  user: { role: 'regular' | 'fitness' | 'admin' };
}

interface AuthPageProps {
  allergens: Allergen[];
  onAuthenticated: () => Promise<void>;
  onNavigate: (page: AppPage) => void;
}

export function LoginPage({ onAuthenticated, onNavigate }: Pick<AuthPageProps, 'onAuthenticated' | 'onNavigate'>) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<AuthSuccess>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (res.token) setAuthToken(res.token);
      await onAuthenticated();
      onNavigate(res.user.role === 'admin' ? 'admin-dashboard' : 'dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E6E3D8] rounded-2xl p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold text-[#14221B]">Sign in to SmartBite</h1>
          <p className="text-sm text-[#53625A]">
            Access your orders, allergy preferences, and daily nutrition dashboard.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#14221B]">Email address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
              placeholder="you@example.com"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#14221B]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
              placeholder="Enter your password"
            />
          </div>

          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="text-center text-sm text-[#53625A] space-y-2 pt-2 border-t border-[#F0EDE3]">
          <p>
            New to SmartBite?{' '}
            <button
              onClick={() => onNavigate('register')}
              className="font-semibold text-[#1D6F42] hover:underline cursor-pointer"
            >
              Create an account
            </button>
          </p>
          <p>
            <button
              onClick={() => onNavigate('admin-login')}
              className="text-xs text-[#53625A] hover:text-[#14221B] underline cursor-pointer"
            >
              Administrator login
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage({ allergens, onAuthenticated, onNavigate }: AuthPageProps) {
  const [accountType, setAccountType] = useState<'regular' | 'fitness'>('fitness');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [address, setAddress] = useState('');
  const [foodPreference, setFoodPreference] = useState('All');
  const [dietaryPreference, setDietaryPreference] = useState('Standard');
  const [dietaryRestrictions, setDietaryRestrictions] = useState('');
  const [allergyIds, setAllergyIds] = useState<number[]>([]);

  // Fitness fields
  const [age, setAge] = useState('23');
  const [heightCm, setHeightCm] = useState('172');
  const [weightKg, setWeightKg] = useState('68');
  const [gender, setGender] = useState('prefer_not_to_say');
  const [fitnessGoal, setFitnessGoal] = useState('muscle_building');
  const [activityLevel, setActivityLevel] = useState('moderate');
  const [calTarget, setCalTarget] = useState('');
  const [proTarget, setProTarget] = useState('');
  const [calcHint, setCalcHint] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const toggleAllergy = (id: number) => {
    setAllergyIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const calculateSuggestedTargets = async () => {
    const res = await apiRequest<{
      daily_calorie_target: number;
      daily_protein_target: number;
    }>('/api/nutrition/calculate', {
      method: 'POST',
      body: JSON.stringify({
        age: Number(age),
        height_cm: Number(heightCm),
        weight_kg: Number(weightKg),
        gender,
        fitness_goal: fitnessGoal,
        activity_level: activityLevel,
      }),
    });
    setCalTarget(String(res.daily_calorie_target));
    setProTarget(String(res.daily_protein_target));
    setCalcHint(`Suggested estimate: ${res.daily_calorie_target} kcal · ${res.daily_protein_target}g protein`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<AuthSuccess>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          account_type: accountType,
          full_name: fullName,
          email,
          phone,
          password,
          confirm_password: confirmPassword,
          address,
          food_preference: foodPreference,
          dietary_preference: dietaryPreference,
          dietary_restrictions: dietaryRestrictions,
          allergy_ids: allergyIds,
          age: accountType === 'fitness' ? Number(age) : undefined,
          height_cm: accountType === 'fitness' ? Number(heightCm) : undefined,
          weight_kg: accountType === 'fitness' ? Number(weightKg) : undefined,
          gender: accountType === 'fitness' ? gender : undefined,
          fitness_goal: accountType === 'fitness' ? fitnessGoal : undefined,
          activity_level: accountType === 'fitness' ? activityLevel : undefined,
          daily_calorie_target: calTarget ? Number(calTarget) : undefined,
          daily_protein_target: proTarget ? Number(proTarget) : undefined,
        }),
      });
      if (res.token) setAuthToken(res.token);
      await onAuthenticated();
      onNavigate('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="bg-white border border-[#E6E3D8] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#14221B]">
            Create your SmartBite account
          </h1>
          <p className="text-sm text-[#53625A]">
            Choose a Regular account for quick food ordering or a Fitness profile for personalized calorie and protein goals.
          </p>
        </div>

        {/* Account type switch */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F0E8] rounded-xl">
          <button
            type="button"
            onClick={() => setAccountType('regular')}
            className={`py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              accountType === 'regular' ? 'bg-white text-[#14221B] shadow-sm' : 'text-[#53625A]'
            }`}
          >
            Regular User
          </button>
          <button
            type="button"
            onClick={() => setAccountType('fitness')}
            className={`py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
              accountType === 'fitness' ? 'bg-white text-[#14221B] shadow-sm' : 'text-[#53625A]'
            }`}
          >
            Fitness User
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#14221B]">Full name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#14221B]">Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#14221B]">Phone number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#14221B]">Delivery address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, area, landmark"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#14221B]">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#14221B]">Confirm password</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#14221B]">Food preference</label>
              <select
                value={foodPreference}
                onChange={(e) => setFoodPreference(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg"
              >
                <option value="All">All cuisines</option>
                <option value="South Indian">South Indian</option>
                <option value="North Indian">North Indian</option>
                <option value="Healthy Meals">Healthy Meals</option>
                <option value="High-Protein Foods">High-Protein Foods</option>
                <option value="Salads">Salads</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#14221B]">Dietary preference</label>
              <select
                value={dietaryPreference}
                onChange={(e) => setDietaryPreference(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg"
              >
                <option value="Standard">No restriction</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="Eggetarian">Eggetarian</option>
              </select>
            </div>
          </div>

          {accountType === 'fitness' && (
            <div className="p-5 bg-[#FAF9F5] border border-[#E6E3D8] rounded-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-[#14221B]">
                  Fitness profile & daily targets
                </h2>
                <button
                  type="button"
                  onClick={calculateSuggestedTargets}
                  className="text-xs font-semibold text-[#1D6F42] hover:underline cursor-pointer"
                >
                  Auto-calculate targets
                </button>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#53625A]">Age</label>
                  <input
                    type="number"
                    min={13}
                    max={100}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#53625A]">Height (cm)</label>
                  <input
                    type="number"
                    min={110}
                    max={240}
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#53625A]">Weight (kg)</label>
                  <input
                    type="number"
                    min={30}
                    max={250}
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#53625A]">Gender (optional)</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg"
                  >
                    <option value="prefer_not_to_say">Prefer not to say</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#53625A]">Fitness goal</label>
                  <select
                    value={fitnessGoal}
                    onChange={(e) => setFitnessGoal(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg"
                  >
                    <option value="weight_loss">Weight loss</option>
                    <option value="weight_gain">Weight gain</option>
                    <option value="muscle_building">Muscle building</option>
                    <option value="maintenance">Weight maintenance</option>
                    <option value="general_fitness">General fitness</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#53625A]">Activity level</label>
                  <select
                    value={activityLevel}
                    onChange={(e) => setActivityLevel(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg"
                  >
                    <option value="sedentary">Sedentary</option>
                    <option value="light">Lightly active</option>
                    <option value="moderate">Moderately active</option>
                    <option value="active">Active</option>
                    <option value="very_active">Very active</option>
                  </select>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#53625A]">Daily calorie target (kcal)</label>
                  <input
                    type="number"
                    placeholder="Auto-calculated if blank"
                    value={calTarget}
                    onChange={(e) => setCalTarget(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#53625A]">Daily protein target (g)</label>
                  <input
                    type="number"
                    placeholder="Auto-calculated if blank"
                    value={proTarget}
                    onChange={(e) => setProTarget(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg"
                  />
                </div>
              </div>
              <input
                value={dietaryRestrictions}
                onChange={(e) => setDietaryRestrictions(e.target.value)}
                placeholder="Additional dietary restrictions (optional, e.g. Low sodium)"
                className="w-full px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg"
              />
              {calcHint && <p className="text-xs text-[#1D6F42] font-mono">{calcHint}</p>}
              <p className="text-[11px] text-[#53625A]">
                Estimated targets are educational guidelines based on Mifflin-St Jeor, not medical prescriptions.
              </p>
            </div>
          )}

          {/* Allergy preferences */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-[#14221B]">
              Allergy warnings to flag (select any that apply)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {allergens.map((alg) => (
                <label
                  key={alg.id}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer ${
                    allergyIds.includes(alg.id)
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] font-semibold'
                      : 'bg-[#FAF9F5] border-[#E6E3D8] text-[#14221B]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={allergyIds.includes(alg.id)}
                    onChange={() => toggleAllergy(alg.id)}
                    className="accent-[#B91C1C]"
                  />
                  <span>{alg.name}</span>
                </label>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Creating account...' : `Create ${accountType === 'fitness' ? 'Fitness' : 'Regular'} Account`}
          </button>
        </form>

        <p className="text-center text-sm text-[#53625A]">
          Already registered?{' '}
          <button
            onClick={() => onNavigate('login')}
            className="font-semibold text-[#1D6F42] hover:underline cursor-pointer"
          >
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}

export function AdminLoginPage({ onAuthenticated, onNavigate }: Pick<AuthPageProps, 'onAuthenticated' | 'onNavigate'>) {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [fullName, setFullName] = useState('SmartBite Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiRequest<{ needs_first_run_setup: boolean }>('/api/auth/admin-status').then((d) =>
      setNeedsSetup(d.needs_first_run_setup),
    );
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = needsSetup ? '/api/auth/admin-claim' : '/api/auth/login';
      const body = needsSetup
        ? { full_name: fullName, email, password }
        : { email, password, admin_portal: true };
      const res = await apiRequest<AuthSuccess>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (res.token) setAuthToken(res.token);
      await onAuthenticated();
      onNavigate('admin-dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E6E3D8] rounded-2xl p-8 space-y-5">
        <div className="flex items-center gap-2.5 text-[#1D6F42]">
          <ShieldCheck className="w-6 h-6" />
          <h1 className="font-display text-2xl font-bold text-[#14221B]">
            {needsSetup ? 'Set up admin account' : 'Administrator sign in'}
          </h1>
        </div>
        <p className="text-sm text-[#53625A] leading-relaxed">
          {needsSetup
            ? 'No administrator password is saved yet. Claim the first admin account below—this setup form locks permanently once submitted.'
            : 'Sign in with your administrator email and password to manage restaurants, food nutrition, users, and orders.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsSetup && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#14221B]">Admin name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg"
              />
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#14221B]">Admin email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@smartbite.com"
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#14221B]">Password</label>
            <input
              type="password"
              required
              minLength={needsSetup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={needsSetup ? 'Minimum 8 characters' : 'Enter admin password'}
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg"
            />
          </div>
          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
          <button
            type="submit"
            disabled={loading || needsSetup === null}
            className="w-full py-2.5 text-sm font-semibold text-white bg-[#14221B] hover:bg-[#1D6F42] rounded-lg cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Processing...' : needsSetup ? 'Claim Admin Account' : 'Sign in to Admin'}
          </button>
        </form>
      </div>
    </div>
  );
}
