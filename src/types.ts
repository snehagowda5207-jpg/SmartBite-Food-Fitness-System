export type UserRole = 'regular' | 'fitness' | 'admin';

export interface Allergen {
  id: number;
  name: string;
  severity_note?: string;
}

export interface Ingredient {
  id: number;
  name: string;
  category: string;
  ingredient_type: string;
  description: string;
  calories_per_100g: number;
  protein_per_100g: number;
  quantity_note?: string;
  allergen_name?: string | null;
  source_name?: string | null;
}

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  is_active: number;
  created_at?: string;
}

export interface UserProfile {
  user_id: number;
  food_preference: string;
  dietary_preference: string;
  dietary_restrictions: string;
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  gender: string | null;
  fitness_goal: string | null;
  activity_level: string | null;
  daily_calorie_target: number;
  daily_protein_target: number;
  daily_carb_target: number;
  daily_fat_target: number;
  daily_fibre_target: number;
}

export interface Address {
  id: number;
  label: string;
  street_address: string;
  city: string;
  postal_code: string;
  is_default: number;
}

export interface Restaurant {
  id: number;
  name: string;
  slug: string;
  image_url: string;
  description: string;
  address: string;
  contact_phone: string;
  category: string;
  opening_hours: string;
  rating: number;
  review_count: number;
  is_available: number;
  delivery_time_min: number;
  dish_count?: number;
}

export interface FoodCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  item_count?: number;
}

export interface FoodItem {
  id: number;
  restaurant_id: number;
  restaurant_name: string;
  restaurant_address?: string;
  restaurant_available: number;
  restaurant_rating?: number;
  delivery_time_min?: number;
  category_id: number;
  category_name: string;
  name: string;
  image_url: string;
  description: string;
  price: number;
  serving_size: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  fibre_g: number;
  diet_type: 'veg' | 'vegan' | 'non_veg' | 'eggetarian';
  prep_time_min: number;
  is_available: number;
  is_popular: number;
  is_sample_nutrition: number;
  secondary_tags: string;
  rating: number;
  allergens: Allergen[];
  ingredients?: Ingredient[];
  match_reason?: string;
  fit_label?: string;
}

export interface FoodCustomization {
  id: number;
  food_id: number | null;
  label: string;
  extra_price: number;
  extra_calories: number;
  extra_protein_g: number;
}

export interface CartItem {
  id: number;
  food_id: number;
  quantity: number;
  customization_ids: string;
  customization_note: string;
  extra_price: number;
  extra_calories: number;
  extra_protein_g: number;
  name: string;
  image_url: string;
  price: number;
  unit_price: number;
  line_total: number;
  serving_size: string;
  diet_type: string;
  unit_calories: number;
  unit_protein_g: number;
  carbs_g: number;
  fats_g: number;
  fibre_g: number;
  restaurant_id: number;
  restaurant_name: string;
  restaurant_available: number;
  allergens: Allergen[];
  allergen_conflicts: string[];
}

export interface CartState {
  items: CartItem[];
  item_count: number;
  subtotal: number;
  tax_amount: number;
  delivery_fee: number;
  estimated_total: number;
  nutrition: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fats_g: number;
    fibre_g: number;
  };
}

export interface OrderItem {
  id: number;
  food_id: number | null;
  food_name: string;
  quantity: number;
  unit_price: number;
  customization_note: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  fibre_g: number;
}

export interface OrderRecord {
  id: number;
  order_code: string;
  restaurant_name?: string;
  customer_name?: string;
  customer_email?: string;
  delivery_address: string;
  subtotal: number;
  tax_amount: number;
  delivery_fee: number;
  discount_amount: number;
  coupon_code: string | null;
  total_amount: number;
  total_calories: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fats_g: number;
  total_fibre_g: number;
  order_status: 'pending' | 'confirmed' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled';
  payment_status: string;
  payment_method?: string;
  transaction_ref?: string;
  created_at: string;
  items?: OrderItem[];
}

export interface Coupon {
  id: number;
  code: string;
  description: string;
  discount_type: 'percent' | 'flat';
  discount_value: number;
  min_order_amount: number;
  max_discount: number | null;
}

export interface Review {
  id: number;
  author_name: string;
  food_name?: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface NutritionSummary {
  date: string;
  targets: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fats_g: number;
    fibre_g: number;
  };
  consumed: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fats_g: number;
    fibre_g: number;
    order_count: number;
  };
  remaining: {
    calories: number;
    protein_g: number;
    over_calories: number;
  };
  day_logs: Array<{
    id: number;
    order_id: number;
    order_code: string;
    log_date: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fats_g: number;
    fibre_g: number;
    source_note: string;
    total_amount: number;
  }>;
  history: Array<{
    log_date: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fats_g: number;
    fibre_g: number;
    order_count: number;
  }>;
  disclaimer: string;
}

export type AppPage =
  | 'home'
  | 'about'
  | 'restaurants'
  | 'restaurant-detail'
  | 'menu'
  | 'food-detail'
  | 'cart'
  | 'checkout'
  | 'order-confirmation'
  | 'orders'
  | 'dashboard'
  | 'nutrition'
  | 'favourites'
  | 'profile'
  | 'login'
  | 'register'
  | 'admin-login'
  | 'admin-dashboard';
