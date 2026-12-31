# SmartBite — AI-Powered Online Food Ordering & Fitness Management System

SmartBite is a full-stack web application combining restaurant browsing and food ordering with ingredient transparency, allergy warnings, automated nutrition tracking, and personalized recommendations.

## Stack & Architecture

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons (`src/`)
- **Backend:** Express.js + TypeScript (`server.ts`, `server/`)
- **Database:** SQLite (`database/smartbite.db`) initialized from the normalized 22-table `database/schema.sql` with `PRAGMA foreign_keys = ON` and transactional order placement
- **Nutrition Utility Module:** Standalone `java/NutritionCalculator.java` (Mifflin-St Jeor BMR, TDEE, and goal-based calorie/protein estimates), mirrored server-side in `server/nutritionCalc.ts`
- **AI Recommendations:** Server-side `@google/genai` Interactions API (`gemini-helium`) in `server/recommendations.ts`, with a transparent **Rule-Based Nutrition Engine** tab

## Normalized 22-Table SQLite Schema (`database/schema.sql`)

```mermaid
erDiagram
  users ||--o| user_profiles : has
  users ||--o{ addresses : saves
  users ||--o{ user_allergy_preferences : flags
  allergens ||--o{ user_allergy_preferences : referenced_by
  restaurants ||--o{ food_items : serves
  food_categories ||--o{ food_items : classifies
  food_items ||--o{ food_ingredients : contains
  ingredients ||--o{ food_ingredients : used_in
  ingredients ||--o{ ingredient_sources : sourced_from
  allergens ||--o{ ingredients : present_in
  food_items ||--o{ food_allergens : warns
  allergens ||--o{ food_allergens : tagged_on
  users ||--|| carts : owns
  carts ||--o{ cart_items : holds
  food_items ||--o{ cart_items : added_to
  food_items ||--o{ food_customization : offers
  users ||--o{ orders : places
  orders ||--o{ order_items : contains
  orders ||--o| payments : settled_by
  users ||--o{ nutrition_history : tracks
  orders ||--o| nutrition_history : logs_once
  users ||--o{ favourites : bookmarks
  food_items ||--o{ favourites : liked_by
  users ||--o{ reviews : writes
```

Tables included: `users`, `user_profiles`, `addresses`, `restaurants`, `food_categories`, `food_items`, `ingredients`, `food_ingredients`, `allergens`, `food_allergens`, `user_allergy_preferences`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `favourites`, `coupons`, `food_customization`, `nutrition_history`, `ingredient_sources`, `reviews` (plus `sessions` for hashed opaque session tokens).

## Environment Variables

Configure secrets in `.env` (or AI Studio **Settings > Secrets**):

- `GEMINI_API_KEY` — Enables the live Gemini AI food recommendation tab. When unset, the Rule-Based Nutrition Engine still works immediately.
- `SMARTBITE_ADMIN_PASSWORD` — Optional administrator passcode. When unset, visiting **Admin Login** lets you claim the first administrator account securely once.

## Running Locally

```bash
npm install
npm run dev
```

For production:

```bash
npm run build
npm start
```

Optional standalone Java utility test (requires JDK):

```bash
javac java/NutritionCalculator.java
java -cp java NutritionCalculator targets 23 172 68 male muscle_building moderate
```

## Notes & Disclaimers

- All seeded menu nutrition figures are **sample data** editable in the Admin Dashboard.
- Calorie and protein targets are educational estimates, **not medical prescriptions**.
- Online payments inside development use a clearly labelled **Simulated Online Payment** mode; no real charges occur.
