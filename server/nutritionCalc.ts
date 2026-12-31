/**
 * SmartBite Nutrition & Fitness Calculation Utility
 * Mirrors the exact formulas documented in java/NutritionCalculator.java so the
 * server provides consistent Mifflin-St Jeor BMR, TDEE, and daily macro guidelines
 * across every runtime. Values are educational estimates, not medical prescriptions.
 */

export type FitnessGoal =
  | 'weight_loss'
  | 'weight_gain'
  | 'muscle_building'
  | 'maintenance'
  | 'general_fitness';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export interface TargetInput {
  age: number;
  heightCm: number;
  weightKg: number;
  gender?: string | null;
  fitnessGoal: FitnessGoal;
  activityLevel: ActivityLevel;
}

export interface TargetResult {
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
}

export function calculateBMR(
  age: number,
  heightCm: number,
  weightKg: number,
  gender?: string | null,
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const g = (gender || '').toLowerCase();
  if (g === 'female') return base - 161;
  if (g === 'male') return base + 5;
  return base - 78;
}

export function getActivityMultiplier(activityLevel: ActivityLevel): number {
  switch (activityLevel) {
    case 'sedentary':
      return 1.2;
    case 'light':
      return 1.375;
    case 'moderate':
      return 1.55;
    case 'active':
      return 1.725;
    case 'very_active':
      return 1.9;
    default:
      return 1.375;
  }
}

export function calculateNutritionTargets(input: TargetInput): TargetResult {
  const age = Math.min(100, Math.max(13, Number(input.age) || 24));
  const heightCm = Math.min(240, Math.max(110, Number(input.heightCm) || 170));
  const weightKg = Math.min(250, Math.max(30, Number(input.weightKg) || 68));

  const bmr = calculateBMR(age, heightCm, weightKg, input.gender);
  const tdee = bmr * getActivityMultiplier(input.activityLevel);

  let targetCalories = Math.round(tdee);
  let proteinFactor = 1.4;
  switch (input.fitnessGoal) {
    case 'weight_loss':
      targetCalories = Math.max(1200, Math.round(tdee - 450));
      proteinFactor = 1.6;
      break;
    case 'weight_gain':
      targetCalories = Math.round(tdee + 350);
      proteinFactor = 1.6;
      break;
    case 'muscle_building':
      targetCalories = Math.round(tdee + 250);
      proteinFactor = 1.8;
      break;
    case 'general_fitness':
      targetCalories = Math.round(tdee - 100);
      proteinFactor = 1.3;
      break;
    case 'maintenance':
    default:
      targetCalories = Math.round(tdee);
      proteinFactor = 1.4;
      break;
  }

  const targetProtein = Math.max(45, Math.round(weightKg * proteinFactor));
  const targetFat = Math.max(35, Math.round((targetCalories * 0.27) / 9));
  const targetCarbs = Math.max(
    50,
    Math.round((targetCalories - targetProtein * 4 - targetFat * 9) / 4),
  );
  const targetFibre = Math.max(22, Math.round((targetCalories / 1000) * 14));

  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  let bmi_label = 'Healthy range estimate';
  if (bmi < 18.5) bmi_label = 'Underweight range estimate';
  else if (bmi >= 25 && bmi < 30) bmi_label = 'Above standard range estimate';
  else if (bmi >= 30) bmi_label = 'High range estimate';

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    daily_calorie_target: targetCalories,
    daily_protein_target: targetProtein,
    daily_carb_target: targetCarbs,
    daily_fat_target: targetFat,
    daily_fibre_target: targetFibre,
    bmi,
    bmi_label,
    disclaimer:
      'Sample nutritional calculations are educational estimates based on Mifflin-St Jeor and not medical prescriptions.',
  };
}

export function roundMacro(val: number): number {
  return Math.round(val * 10) / 10;
}
