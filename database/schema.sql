-- SmartBite Normalized SQLite Database Schema
-- Enables strict foreign key enforcement
PRAGMA foreign_keys = ON;

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('regular', 'fitness', 'admin')) DEFAULT 'regular',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. user_profiles
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id INTEGER PRIMARY KEY,
  food_preference TEXT NOT NULL DEFAULT 'All',
  dietary_preference TEXT NOT NULL DEFAULT 'Standard',
  dietary_restrictions TEXT NOT NULL DEFAULT '',
  age INTEGER,
  height_cm REAL,
  weight_kg REAL,
  gender TEXT,
  fitness_goal TEXT CHECK (fitness_goal IN ('weight_loss', 'weight_gain', 'muscle_building', 'maintenance', 'general_fitness')),
  activity_level TEXT CHECK (activity_level IN ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  daily_calorie_target INTEGER DEFAULT 2000,
  daily_protein_target INTEGER DEFAULT 80,
  daily_carb_target INTEGER DEFAULT 240,
  daily_fat_target INTEGER DEFAULT 65,
  daily_fibre_target INTEGER DEFAULT 30,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. addresses
CREATE TABLE IF NOT EXISTS addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  label TEXT NOT NULL DEFAULT 'Home',
  street_address TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Bengaluru',
  postal_code TEXT NOT NULL DEFAULT '560001',
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. restaurants
CREATE TABLE IF NOT EXISTS restaurants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  image_url TEXT NOT NULL,
  description TEXT NOT NULL,
  address TEXT NOT NULL,
  contact_phone TEXT NOT NULL,
  category TEXT NOT NULL,
  opening_hours TEXT NOT NULL DEFAULT '8:00 AM - 10:30 PM',
  rating REAL NOT NULL DEFAULT 4.4,
  review_count INTEGER NOT NULL DEFAULT 0,
  is_available INTEGER NOT NULL DEFAULT 1,
  delivery_time_min INTEGER NOT NULL DEFAULT 25,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. food_categories
CREATE TABLE IF NOT EXISTS food_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 6. food_items
CREATE TABLE IF NOT EXISTS food_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  restaurant_id INTEGER NOT NULL,
  category_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  image_url TEXT NOT NULL,
  description TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 0),
  serving_size TEXT NOT NULL,
  calories INTEGER NOT NULL CHECK (calories >= 0),
  protein_g REAL NOT NULL CHECK (protein_g >= 0),
  carbs_g REAL NOT NULL CHECK (carbs_g >= 0),
  fats_g REAL NOT NULL CHECK (fats_g >= 0),
  fibre_g REAL NOT NULL CHECK (fibre_g >= 0),
  diet_type TEXT NOT NULL CHECK (diet_type IN ('veg', 'vegan', 'non_veg', 'eggetarian')) DEFAULT 'veg',
  prep_time_min INTEGER NOT NULL DEFAULT 15,
  is_available INTEGER NOT NULL DEFAULT 1,
  is_popular INTEGER NOT NULL DEFAULT 0,
  is_sample_nutrition INTEGER NOT NULL DEFAULT 1,
  secondary_tags TEXT NOT NULL DEFAULT '',
  rating REAL NOT NULL DEFAULT 4.5,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES food_categories(id) ON DELETE RESTRICT
);

-- 7. ingredients
CREATE TABLE IF NOT EXISTS ingredients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  ingredient_type TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  calories_per_100g REAL DEFAULT 0,
  protein_per_100g REAL DEFAULT 0,
  allergen_id INTEGER,
  FOREIGN KEY (allergen_id) REFERENCES allergens(id) ON DELETE SET NULL
);

-- 8. food_ingredients (M:N)
CREATE TABLE IF NOT EXISTS food_ingredients (
  food_id INTEGER NOT NULL,
  ingredient_id INTEGER NOT NULL,
  quantity_note TEXT NOT NULL DEFAULT 'Standard portion',
  PRIMARY KEY (food_id, ingredient_id),
  FOREIGN KEY (food_id) REFERENCES food_items(id) ON DELETE CASCADE,
  FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE
);

-- 9. allergens
CREATE TABLE IF NOT EXISTS allergens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  severity_note TEXT NOT NULL DEFAULT 'Common dietary allergen'
);

-- 10. food_allergens (M:N)
CREATE TABLE IF NOT EXISTS food_allergens (
  food_id INTEGER NOT NULL,
  allergen_id INTEGER NOT NULL,
  PRIMARY KEY (food_id, allergen_id),
  FOREIGN KEY (food_id) REFERENCES food_items(id) ON DELETE CASCADE,
  FOREIGN KEY (allergen_id) REFERENCES allergens(id) ON DELETE CASCADE
);

-- 11. user_allergy_preferences (M:N)
CREATE TABLE IF NOT EXISTS user_allergy_preferences (
  user_id INTEGER NOT NULL,
  allergen_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, allergen_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (allergen_id) REFERENCES allergens(id) ON DELETE CASCADE
);

-- 12. carts
CREATE TABLE IF NOT EXISTS carts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 13. cart_items
CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cart_id INTEGER NOT NULL,
  food_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  customization_ids TEXT NOT NULL DEFAULT '',
  customization_note TEXT NOT NULL DEFAULT '',
  extra_price REAL NOT NULL DEFAULT 0,
  extra_calories INTEGER NOT NULL DEFAULT 0,
  extra_protein_g REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (cart_id, food_id, customization_ids),
  FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE,
  FOREIGN KEY (food_id) REFERENCES food_items(id) ON DELETE CASCADE
);

-- 14. orders
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  restaurant_id INTEGER,
  delivery_address TEXT NOT NULL,
  subtotal REAL NOT NULL,
  tax_amount REAL NOT NULL,
  delivery_fee REAL NOT NULL,
  discount_amount REAL NOT NULL DEFAULT 0,
  coupon_code TEXT,
  total_amount REAL NOT NULL,
  total_calories INTEGER NOT NULL DEFAULT 0,
  total_protein_g REAL NOT NULL DEFAULT 0,
  total_carbs_g REAL NOT NULL DEFAULT 0,
  total_fats_g REAL NOT NULL DEFAULT 0,
  total_fibre_g REAL NOT NULL DEFAULT 0,
  order_status TEXT NOT NULL CHECK (order_status IN ('pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled')) DEFAULT 'confirmed',
  payment_status TEXT NOT NULL CHECK (payment_status IN ('pending', 'paid_simulated', 'cod_due', 'refunded')) DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE SET NULL
);

-- 15. order_items
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  food_id INTEGER,
  restaurant_id INTEGER,
  food_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price REAL NOT NULL,
  customization_note TEXT NOT NULL DEFAULT '',
  calories INTEGER NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fats_g REAL NOT NULL,
  fibre_g REAL NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (food_id) REFERENCES food_items(id) ON DELETE SET NULL,
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE SET NULL
);

-- 16. payments
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('cod', 'online_simulated')),
  amount REAL NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'completed_simulated', 'cod_pending', 'refunded')),
  transaction_ref TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 17. favourites
CREATE TABLE IF NOT EXISTS favourites (
  user_id INTEGER NOT NULL,
  food_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, food_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (food_id) REFERENCES food_items(id) ON DELETE CASCADE
);

-- 18. coupons
CREATE TABLE IF NOT EXISTS coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  description TEXT NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'flat')),
  discount_value REAL NOT NULL,
  min_order_amount REAL NOT NULL DEFAULT 0,
  max_discount REAL,
  is_active INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT
);

-- 19. food_customization
CREATE TABLE IF NOT EXISTS food_customization (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  food_id INTEGER,
  label TEXT NOT NULL,
  extra_price REAL NOT NULL DEFAULT 0,
  extra_calories INTEGER NOT NULL DEFAULT 0,
  extra_protein_g REAL NOT NULL DEFAULT 0,
  extra_carbs_g REAL NOT NULL DEFAULT 0,
  extra_fats_g REAL NOT NULL DEFAULT 0,
  extra_fibre_g REAL NOT NULL DEFAULT 0,
  is_global INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (food_id) REFERENCES food_items(id) ON DELETE CASCADE
);

-- 20. nutrition_history
CREATE TABLE IF NOT EXISTS nutrition_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  order_id INTEGER NOT NULL,
  log_date TEXT NOT NULL,
  calories INTEGER NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fats_g REAL NOT NULL,
  fibre_g REAL NOT NULL,
  source_note TEXT NOT NULL DEFAULT 'Eligible SmartBite order',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, order_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- 21. ingredient_sources
CREATE TABLE IF NOT EXISTS ingredient_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ingredient_id INTEGER,
  source_name TEXT NOT NULL,
  origin_region TEXT NOT NULL,
  verification_note TEXT NOT NULL,
  FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE SET NULL
);

-- 22. reviews
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  restaurant_id INTEGER,
  food_id INTEGER,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
  FOREIGN KEY (food_id) REFERENCES food_items(id) ON DELETE CASCADE
);

-- Authentication sessions table (server-side verified opaque tokens)
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_food_items_restaurant ON food_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_food_items_category ON food_items(category_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);
CREATE INDEX IF NOT EXISTS idx_nutrition_user_date ON nutrition_history(user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_reviews_food ON reviews(food_id);
CREATE INDEX IF NOT EXISTS idx_reviews_restaurant ON reviews(restaurant_id);
