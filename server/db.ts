import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DB_DIR = path.resolve(process.cwd(), 'database');
const DB_PATH = path.join(DB_DIR, 'smartbite.db');
const SCHEMA_PATH = path.join(DB_DIR, 'schema.sql');

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initDatabase(): void {
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf-8');
  db.exec(schemaSql);

  const restaurantCount = (
    db.prepare('SELECT COUNT(*) as c FROM restaurants').get() as { c: number }
  ).c;
  if (restaurantCount === 0) {
    seedDatabase();
  }
  syncMediaImages();
}

export const RESTAURANT_IMAGES: Record<string, string> = {
  'GreenFork Kitchen': '/src/assets/images/rest_greenfork_1797933945830.jpg',
  'Spice Craft Kitchen': '/src/assets/images/rest_spicecraft_1797933951775.jpg',
  'Dakshin Tiffin House': '/src/assets/images/rest_dakshin_1797933945897.jpg',
  'Deccan Biryani & Grill': '/src/assets/images/rest_deccan.jpg',
  'Pulse & Blend Bar': '/src/assets/images/rest_pulseblend_1797933946286.jpg',
  'Hearth & Grain Café': '/src/assets/images/rest_hearth_grain_1797934859706.jpg',
};

export const FOOD_IMAGES: Record<string, string> = {
  'Herb Grilled Chicken Plate': '/src/assets/images/dish_grilled_chicken_1797930890503.jpg',
  'Garden Vegetable Salad': '/src/assets/images/dish_garden_salad_1797933476240.jpg',
  'Avocado Quinoa Power Bowl': '/src/assets/images/dish_avocado_quinoa_1797933944355.jpg',
  'Crispy Tofu Stir-Fry Bowl': '/src/assets/images/dish_tofu_stirfry_1797933480169.jpg',
  'Coastal Herb Fish Fillet': '/src/assets/images/dish_fish_fillet.jpg',
  'Chickpea Cucumber Crunch': '/src/assets/images/dish_chickpea_crunch_1797933481341.jpg',
  'Paneer Rice Bowl': '/src/assets/images/dish_paneer_bowl_1797930887321.jpg',
  'Rajma Brown Rice Bowl': '/src/assets/images/dish_rajma_rice.jpg',
  'Dal Tadka & Jeera Rice': '/src/assets/images/dish_dal_tadka.jpg',
  'Paneer Wrap': '/src/assets/images/dish_paneer_wrap.jpg',
  'Palak Paneer Light': '/src/assets/images/dish_palak_paneer.jpg',
  'Roasted Masala Chickpeas': '/src/assets/images/dish_masala_chickpeas.jpg',
  'Masala Dosa': '/src/assets/images/dish_masala_dosa_1797930889509.jpg',
  'Idli and Sambar': '/src/assets/images/dish_idli_sambar_1797933480275.jpg',
  'Pesarattu Moong Dosa': '/src/assets/images/dish_pesarattu.jpg',
  'Ragi Millet Idli Plate': '/src/assets/images/dish_ragi_idli.jpg',
  'South Indian Mini Meals': '/src/assets/images/dish_south_indian_meals.jpg',
  'Chicken Biryani': '/src/assets/images/dish_chicken_biryani_1797930891072.jpg',
  'Grilled Chicken Skewers': '/src/assets/images/dish_chicken_skewers.jpg',
  'Pepper Garlic Prawn Bowl': '/src/assets/images/dish_garlic_prawns.jpg',
  'Egg Fried Brown Rice': '/src/assets/images/dish_egg_fried_rice.jpg',
  'Smoked Chicken Wrap': '/src/assets/images/dish_smoked_chicken_wrap_1797933480145.jpg',
  'Protein Smoothie': '/src/assets/images/dish_protein_smoothie_1797930889274.jpg',
  'Oats Bowl': '/src/assets/images/dish_oats_bowl.jpg',
  'Fruit Bowl': '/src/assets/images/dish_fruit_bowl.jpg',
  'Peanut Banana Power Shake': '/src/assets/images/dish_peanut_shake.jpg',
  'Berry Yogurt Parfait': '/src/assets/images/dish_berry_parfait.jpg',
  'Cashew Chia Pudding': '/src/assets/images/dish_chia_jars_a.jpg',
  'Vegetable Burger': '/src/assets/images/dish_vegetable_burger_1797933477527.jpg',
  'Egg Sandwich': '/src/assets/images/dish_egg_sandwich_plate.jpg',
  'Grilled Cheese Tomato Toastie': '/src/assets/images/dish_grilled_cheese_tomato_1797933944825.jpg',
  'Avocado Egg Toast': '/src/assets/images/dish_avocado_egg_toast.jpg',
};

function syncMediaImages(): void {
  const updateRest = db.prepare(
    'UPDATE restaurants SET image_url = ? WHERE name = ? AND image_url != ?',
  );
  const updateFood = db.prepare(
    'UPDATE food_items SET image_url = ?, updated_at = datetime(\'now\') WHERE name = ? AND image_url != ?',
  );
  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare(
      `UPDATE restaurants SET
         name = ?,
         slug = ?,
         image_url = ?,
         description = ?,
         address = ?,
         contact_phone = ?,
         category = ?,
         opening_hours = ?,
         rating = ?,
         review_count = ?,
         is_available = 1,
         delivery_time_min = ?
       WHERE slug = 'urban-bite-bistro'`,
    ).run(
      'Hearth & Grain Café',
      'hearth-grain-cafe',
      RESTAURANT_IMAGES['Hearth & Grain Café'],
      'Artisan sourdough bakery-café crafting grilled burgers, warm egg sandwiches, toasted sourdough melts, and balanced all-day bites.',
      'Whitefield Main Road, Bengaluru',
      '+91 80 4215 9065',
      'Fast Food',
      '8:00 AM - 10:30 PM',
      4.6,
      184,
      24,
    );
    for (const [name, imgUrl] of Object.entries(RESTAURANT_IMAGES)) {
      updateRest.run(imgUrl, name, imgUrl);
    }
    for (const [name, imgUrl] of Object.entries(FOOD_IMAGES)) {
      updateFood.run(imgUrl, name, imgUrl);
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function seedDatabase(): void {
  db.exec('BEGIN TRANSACTION;');
  try {
    // 1. Seed non-loginable editorial display author for initial public reviews
    const insertUser = db.prepare(
      `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
    );
    const sampleReviewerA = Number(
      insertUser.run(
        'Ananya Rao',
        'ananya.reviews@smartbite.local',
        '',
        '!seeded-display-only!',
        'fitness',
      ).lastInsertRowid,
    );
    const sampleReviewerB = Number(
      insertUser.run(
        'Rohan Kulkarni',
        'rohan.reviews@smartbite.local',
        '',
        '!seeded-display-only!',
        'regular',
      ).lastInsertRowid,
    );

    // 2. Seed Allergens (8 common allergens)
    const allergensData = [
      ['Peanuts', 'Can cause severe allergic reactions in peanut-sensitive individuals'],
      ['Milk', 'Contains dairy lactose and milk proteins'],
      ['Soy', 'Derived from soybeans or soy sauce'],
      ['Gluten', 'Contains wheat, barley, or rye gluten'],
      ['Eggs', 'Contains egg whites or yolk'],
      ['Seafood', 'Includes fish, shrimp, and shellfish'],
      ['Tree Nuts', 'Includes almonds, cashews, walnuts, and pistachios'],
      ['Sesame', 'Includes sesame oil, seeds, and tahini'],
    ];
    const insertAllergen = db.prepare(
      'INSERT INTO allergens (name, severity_note) VALUES (?, ?)',
    );
    const allergenMap = new Map<string, number>();
    for (const [name, note] of allergensData) {
      const id = Number(insertAllergen.run(name, note).lastInsertRowid);
      allergenMap.set(name, id);
    }

    // 3. Seed Food Categories (all 15 requested categories)
    const categoriesData: Array<[string, string, string, number]> = [
      ['Breakfast', 'breakfast', 'Energizing morning bowls, dosas, and oats', 1],
      ['Lunch', 'lunch', 'Balanced midday meals and grain bowls', 2],
      ['Dinner', 'dinner', 'Comforting and macro-friendly evening plates', 3],
      ['Snacks', 'snacks', 'Light bites between meals', 4],
      ['Fast Food', 'fast-food', 'Burgers, wraps, and quick favorites', 5],
      ['South Indian', 'south-indian', 'Fermented classics, sambar, and coastal staples', 6],
      ['North Indian', 'north-indian', 'Tandoor plates, paneer bowls, and rich curries', 7],
      ['Salads', 'salads', 'Crisp seasonal greens and hearty toppings', 8],
      ['Healthy Meals', 'healthy-meals', 'Portion-aware plates calibrated for daily energy', 9],
      ['High-Protein Foods', 'high-protein', 'Protein-forward dishes for muscle recovery', 10],
      ['Low-Calorie Foods', 'low-calorie', 'Lighter options under 350 kcal per serving', 11],
      ['Beverages', 'beverages', 'Protein smoothies, cold brews, and fresh juices', 12],
      ['Desserts', 'desserts', 'Wholesome sweets and mindful treats', 13],
      ['Vegetarian', 'vegetarian', 'Plant-forward and dairy-inclusive vegetarian picks', 14],
      ['Non-Vegetarian', 'non-vegetarian', 'Grilled poultry, eggs, and coastal seafood dishes', 15],
    ];
    const insertCat = db.prepare(
      'INSERT INTO food_categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)',
    );
    const catMap = new Map<string, number>();
    for (const [name, slug, desc, order] of categoriesData) {
      const id = Number(insertCat.run(name, slug, desc, order).lastInsertRowid);
      catMap.set(name, id);
    }

    // 4. Seed Ingredients + Ingredient Sources
    const ingredientsData: Array<[string, string, string, string, number, number, string | null, string]> = [
      ['Paneer', 'Dairy', 'Vegetarian', 'Fresh Indian cottage cheese rich in casein protein', 265, 18.3, 'Milk', 'Karnataka local dairy cooperative'],
      ['Chicken Breast', 'Meat', 'Non-Vegetarian', 'Lean skinless poultry breast', 165, 31.0, null, 'Certified farm-fresh poultry'],
      ['Basmati Rice', 'Grains', 'Vegan', 'Long-grain aromatic rice', 130, 2.7, null, 'Dehradun heirloom grain mills'],
      ['Brown Rice', 'Grains', 'Vegan', 'Whole grain high-fibre rice', 123, 2.7, null, 'Organic paddy farms'],
      ['Quinoa', 'Grains', 'Vegan', 'Complete plant protein pseudo-cereal', 120, 4.4, null, 'Sustainably sourced grain partner'],
      ['Rolled Oats', 'Grains', 'Vegan', 'Whole grain oats high in beta-glucan fibre', 389, 16.9, 'Gluten', 'Natural whole grain mill'],
      ['Whole Wheat Bun', 'Grains', 'Vegetarian', 'Soft baked burger bun made with wheat flour', 250, 9.0, 'Gluten', 'In-house artisan bakery'],
      ['Whole Wheat Wrap', 'Grains', 'Vegan', 'Thin flatbread tortilla', 240, 8.0, 'Gluten', 'In-house artisan bakery'],
      ['Whole Wheat Bread', 'Grains', 'Vegan', 'Multigrain toasted sandwich loaf', 247, 13.0, 'Gluten', 'Local sourdough bakery'],
      ['Potato', 'Vegetables', 'Vegan', 'Starchy tuber used for dosa masala and patties', 77, 2.0, null, 'Hassan regional produce'],
      ['Tomato', 'Vegetables', 'Vegan', 'Fresh vine-ripened tomatoes', 18, 0.9, null, 'Local greenhouse farms'],
      ['Onion', 'Vegetables', 'Vegan', 'Red onions for curries, biryanis, and salads', 40, 1.1, null, 'Nashik regional farms'],
      ['Lettuce', 'Vegetables', 'Vegan', 'Crisp romaine and iceberg salad leaves', 15, 1.4, null, 'Hydroponic urban greens'],
      ['Cucumber', 'Vegetables', 'Vegan', 'Hydrating crisp salad cucumber', 15, 0.7, null, 'Local organic farms'],
      ['Spinach', 'Vegetables', 'Vegan', 'Leafy greens rich in iron and folate', 23, 2.9, null, 'Hydroponic urban greens'],
      ['Broccoli', 'Vegetables', 'Vegan', 'Nutrient-dense cruciferous florets', 34, 2.8, null, 'Nilgiri cool-climate growers'],
      ['Sweet Potato', 'Vegetables', 'Vegan', 'Complex carbohydrate root vegetable', 86, 1.6, null, 'Regional root farms'],
      ['Avocado', 'Fruits', 'Vegan', 'Creamy source of monounsaturated fats', 160, 2.0, null, 'Coorg estate orchards'],
      ['Bell Pepper', 'Vegetables', 'Vegan', 'Sweet crunchy red and yellow capsicum', 31, 1.0, null, 'Local greenhouse farms'],
      ['Chickpeas', 'Pulses', 'Vegan', 'Protein- and fibre-rich kabuli chana', 164, 8.9, null, 'Organic pulse cooperative'],
      ['Lentils (Toor Dal)', 'Pulses', 'Vegan', 'Split pigeon peas for sambar and dal', 116, 7.6, null, 'Deccan pulse mills'],
      ['Urad Dal & Rice Batter', 'Pulses', 'Vegan', 'Naturally fermented idli and dosa batter', 142, 4.8, null, 'Fresh house-fermented daily'],
      ['Kidney Beans (Rajma)', 'Pulses', 'Vegan', 'Hearty red beans high in dietary fibre', 127, 8.7, null, 'Northern valley growers'],
      ['Tofu', 'Pulses', 'Vegan', 'Firm soy bean curd', 144, 15.7, 'Soy', 'Artisan plant-based maker'],
      ['Greek Yogurt', 'Dairy', 'Vegetarian', 'Strained thick yogurt high in protein', 97, 9.0, 'Milk', 'Chilled local creamery'],
      ['Cheddar Cheese', 'Dairy', 'Vegetarian', 'Aged sliced cheese', 402, 25.0, 'Milk', 'Regional dairy producer'],
      ['Butter / Ghee', 'Dairy', 'Vegetarian', 'Clarified butter for tempering spices', 717, 0.9, 'Milk', 'Traditional cultured dairy'],
      ['Milk', 'Dairy', 'Vegetarian', 'Fresh toned dairy milk', 52, 3.3, 'Milk', 'Local dairy collective'],
      ['Eggs', 'Meat', 'Eggetarian', 'Free-range whole chicken eggs', 155, 13.0, 'Eggs', 'Free-range farm supplier'],
      ['Fish Fillet (Basa)', 'Seafood', 'Non-Vegetarian', 'Mild flaky white fish fillet', 90, 17.0, 'Seafood', 'Coastal cold-chain catch'],
      ['Prawns', 'Seafood', 'Non-Vegetarian', 'Lean marinated coastal prawns', 99, 24.0, 'Seafood', 'Coastal cold-chain catch'],
      ['Almonds', 'Nuts', 'Vegan', 'Roasted whole and sliced almonds', 579, 21.0, 'Tree Nuts', 'Premium dry fruit packer'],
      ['Peanuts', 'Nuts', 'Vegan', 'Roasted peanuts and peanut butter', 567, 25.8, 'Peanuts', 'Regional oilseed grower'],
      ['Cashews', 'Nuts', 'Vegan', 'Creamy cashew nuts for gravies and desserts', 553, 18.2, 'Tree Nuts', 'Mangaluru cashew house'],
      ['Chia Seeds', 'Seeds', 'Vegan', 'Omega-3 and fibre-rich seeds', 486, 16.5, null, 'Organic seed importer'],
      ['Sesame Seeds & Tahini', 'Seeds', 'Vegan', 'Nutty roasted sesame paste', 595, 17.0, 'Sesame', 'Traditional stone mill'],
      ['Mixed Berries', 'Fruits', 'Vegan', 'Antioxidant-rich blueberries and strawberries', 45, 0.9, null, 'Cold-stored berry farms'],
      ['Banana', 'Fruits', 'Vegan', 'Potassium-rich ripe banana', 89, 1.1, null, 'Tamil Nadu orchards'],
      ['Seasonal Fruit Mix', 'Fruits', 'Vegan', 'Papaya, apple, pomegranate, and melon', 52, 0.8, null, 'Daily morning market'],
      ['Coconut', 'Fruits', 'Vegan', 'Fresh grated coconut for chutney', 354, 3.3, null, 'Coastal Kerala groves'],
      ['Olive Oil', 'Oils', 'Vegan', 'Cold-pressed extra virgin olive oil', 884, 0.0, null, 'Cold-pressed culinary reserve'],
      ['Mayonnaise', 'Oils', 'Eggetarian', 'Creamy egg-based burger dressing', 680, 1.0, 'Eggs', 'House emulsion batch'],
      ['Mint & Coriander', 'Spices', 'Vegan', 'Fresh herbs for green chutneys', 44, 3.3, null, 'Daily morning market'],
      ['Indian Spice Blend', 'Spices', 'Vegan', 'Turmeric, cumin, garam masala, and saffron', 251, 10.4, null, 'Whole-spice stone grinders'],
      ['Whey Protein Isolate', 'Dairy', 'Vegetarian', 'Unflavored lean protein powder blend', 370, 82.0, 'Milk', 'Lab-tested nutrition supplier'],
      ['Soy Sauce', 'Spices', 'Vegan', 'Naturally brewed fermented soy seasoning', 53, 8.1, 'Soy', 'Traditional fermentation'],
    ];

    const insertIng = db.prepare(
      `INSERT INTO ingredients (name, category, ingredient_type, description, calories_per_100g, protein_per_100g, allergen_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertSource = db.prepare(
      `INSERT INTO ingredient_sources (ingredient_id, source_name, origin_region, verification_note)
       VALUES (?, ?, ?, ?)`,
    );
    const ingMap = new Map<string, number>();
    for (const [name, cat, type, desc, cal, pro, algName, sourceNote] of ingredientsData) {
      const algId = algName ? (allergenMap.get(algName) ?? null) : null;
      const id = Number(insertIng.run(name, cat, type, desc, cal, pro, algId).lastInsertRowid);
      ingMap.set(name, id);
      insertSource.run(id, sourceNote, 'India Regional Supply', 'Sample supplier provenance record');
    }

    // 5. Seed Restaurants (6 diverse restaurants)
    const restaurantsData = [
      [
        'GreenFork Kitchen',
        'greenfork-kitchen',
        RESTAURANT_IMAGES['GreenFork Kitchen'],
        'Macro-calibrated grain bowls, grilled proteins, and hydroponic salads prepared with cold-pressed olive oil and zero refined sugar.',
        '12th Main, Indiranagar, Bengaluru',
        '+91 80 4120 8811',
        'Healthy Meals',
        '7:30 AM - 10:30 PM',
        4.7,
        142,
        1,
        22,
      ],
      [
        'Spice Craft Kitchen',
        'spice-craft-kitchen',
        RESTAURANT_IMAGES['Spice Craft Kitchen'],
        'Modern North Indian plates blending homestyle paneer bowls, slow-cooked dals, and charcoal tandoor dishes with full nutrition labels.',
        '80 Feet Road, Koramangala, Bengaluru',
        '+91 80 4199 3320',
        'North Indian',
        '11:00 AM - 11:00 PM',
        4.6,
        198,
        1,
        28,
      ],
      [
        'Dakshin Tiffin House',
        'dakshin-tiffin-house',
        RESTAURANT_IMAGES['Dakshin Tiffin House'],
        'Traditional South Indian tiffin room serving naturally fermented idlis, crisp masala dosas, millet pongal, and fresh coconut chutneys.',
        '4th Block, Jayanagar, Bengaluru',
        '+91 80 2663 4490',
        'South Indian',
        '6:30 AM - 9:30 PM',
        4.8,
        264,
        1,
        20,
      ],
      [
        'Deccan Biryani & Grill',
        'deccan-biryani-grill',
        RESTAURANT_IMAGES['Deccan Biryani & Grill'],
        'Slow-dum aromatic biryanis paired with yogurt raita, lean grilled chicken tikka, and hearty family platters.',
        'Church Street, Central Bengaluru',
        '+91 80 4092 1205',
        'Non-Vegetarian',
        '12:00 PM - 11:30 PM',
        4.5,
        310,
        1,
        32,
      ],
      [
        'Pulse & Blend Bar',
        'pulse-blend-bar',
        RESTAURANT_IMAGES['Pulse & Blend Bar'],
        'All-day breakfast cafe crafting whey protein smoothies, overnight oats, fresh fruit bowls, and cold-pressed energizers.',
        'HSR Layout Sector 2, Bengaluru',
        '+91 80 4811 7742',
        'Beverages',
        '7:00 AM - 9:00 PM',
        4.7,
        118,
        1,
        18,
      ],
      [
        'Hearth & Grain Café',
        'hearth-grain-cafe',
        RESTAURANT_IMAGES['Hearth & Grain Café'],
        'Artisan sourdough bakery-café crafting grilled burgers, warm egg sandwiches, toasted sourdough melts, and balanced all-day bites.',
        'Whitefield Main Road, Bengaluru',
        '+91 80 4215 9065',
        'Fast Food',
        '8:00 AM - 10:30 PM',
        4.6,
        184,
        1,
        24,
      ],
    ];
    const insertRest = db.prepare(
      `INSERT INTO restaurants (name, slug, image_url, description, address, contact_phone, category, opening_hours, rating, review_count, is_available, delivery_time_min)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const restMap = new Map<string, number>();
    for (const row of restaurantsData) {
      const id = Number(insertRest.run(...row).lastInsertRowid);
      restMap.set(String(row[0]), id);
    }

    // 6. Seed 32 Rich Food Items across all 15 categories & 6 restaurants
    interface SeedFood {
      rest: string;
      cat: string;
      name: string;
      img: string;
      desc: string;
      price: number;
      serving: string;
      cal: number;
      pro: number;
      carbs: number;
      fat: number;
      fibre: number;
      diet: 'veg' | 'vegan' | 'non_veg' | 'eggetarian';
      prep: number;
      avail: number;
      popular: number;
      tags: string;
      rating: number;
      ingredients: string[];
      extraAllergens?: string[];
    }

    const foods: SeedFood[] = [
      // GreenFork Kitchen (Healthy Meals, High-Protein, Salads, Low-Calorie)
      {
        rest: 'GreenFork Kitchen',
        cat: 'High-Protein Foods',
        name: 'Herb Grilled Chicken Plate',
        img: FOOD_IMAGES['Herb Grilled Chicken Plate'],
        desc: 'Marinated grilled chicken breast sliced over roasted sweet potato, charred broccoli, and tri-color quinoa salad.',
        price: 319,
        serving: '380 g plate',
        cal: 495,
        pro: 44,
        carbs: 42,
        fat: 14,
        fibre: 8,
        diet: 'non_veg',
        prep: 18,
        avail: 1,
        popular: 1,
        tags: 'High-Protein Foods,Healthy Meals,Dinner,Lunch,Non-Vegetarian',
        rating: 4.8,
        ingredients: ['Chicken Breast', 'Quinoa', 'Sweet Potato', 'Broccoli', 'Olive Oil', 'Indian Spice Blend'],
      },
      {
        rest: 'GreenFork Kitchen',
        cat: 'Salads',
        name: 'Garden Vegetable Salad',
        img: FOOD_IMAGES['Garden Vegetable Salad'],
        desc: 'Crisp romaine lettuce, cherry tomatoes, cucumber, bell peppers, and roasted chickpeas tossed in olive oil dressing.',
        price: 189,
        serving: '280 g bowl',
        cal: 215,
        pro: 8,
        carbs: 24,
        fat: 9,
        fibre: 7,
        diet: 'vegan',
        prep: 10,
        avail: 1,
        popular: 1,
        tags: 'Salads,Low-Calorie Foods,Healthy Meals,Vegetarian,Lunch',
        rating: 4.6,
        ingredients: ['Lettuce', 'Tomato', 'Cucumber', 'Bell Pepper', 'Chickpeas', 'Olive Oil'],
      },
      {
        rest: 'GreenFork Kitchen',
        cat: 'Salads',
        name: 'Avocado Quinoa Power Bowl',
        img: FOOD_IMAGES['Avocado Quinoa Power Bowl'],
        desc: 'Fluffy quinoa, ripe avocado slices, baby spinach, cucumber, and sesame tahini drizzle.',
        price: 279,
        serving: '340 g bowl',
        cal: 430,
        pro: 13,
        carbs: 44,
        fat: 22,
        fibre: 11,
        diet: 'vegan',
        prep: 12,
        avail: 1,
        popular: 1,
        tags: 'Salads,Healthy Meals,Lunch,Vegetarian',
        rating: 4.7,
        ingredients: ['Quinoa', 'Avocado', 'Spinach', 'Cucumber', 'Sesame Seeds & Tahini', 'Olive Oil'],
      },
      {
        rest: 'GreenFork Kitchen',
        cat: 'Healthy Meals',
        name: 'Crispy Tofu Stir-Fry Bowl',
        img: FOOD_IMAGES['Crispy Tofu Stir-Fry Bowl'],
        desc: 'Seared organic tofu with steamed broccoli, bell peppers, brown rice, and light brewed soy glaze.',
        price: 249,
        serving: '350 g bowl',
        cal: 390,
        pro: 22,
        carbs: 46,
        fat: 12,
        fibre: 7,
        diet: 'vegan',
        prep: 16,
        avail: 1,
        popular: 0,
        tags: 'Healthy Meals,High-Protein Foods,Dinner,Vegetarian',
        rating: 4.5,
        ingredients: ['Tofu', 'Brown Rice', 'Broccoli', 'Bell Pepper', 'Soy Sauce', 'Sesame Seeds & Tahini'],
      },
      {
        rest: 'GreenFork Kitchen',
        cat: 'High-Protein Foods',
        name: 'Coastal Herb Fish Fillet',
        img: FOOD_IMAGES['Coastal Herb Fish Fillet'],
        desc: 'Pan-seared white fish fillet with lemon olive oil, steamed broccoli, and soft mashed sweet potato.',
        price: 349,
        serving: '330 g plate',
        cal: 365,
        pro: 36,
        carbs: 28,
        fat: 11,
        fibre: 5,
        diet: 'non_veg',
        prep: 20,
        avail: 1,
        popular: 0,
        tags: 'High-Protein Foods,Low-Calorie Foods,Dinner,Non-Vegetarian',
        rating: 4.6,
        ingredients: ['Fish Fillet (Basa)', 'Sweet Potato', 'Broccoli', 'Olive Oil', 'Mint & Coriander'],
      },
      {
        rest: 'GreenFork Kitchen',
        cat: 'Low-Calorie Foods',
        name: 'Chickpea Cucumber Crunch',
        img: FOOD_IMAGES['Chickpea Cucumber Crunch'],
        desc: 'Light protein-rich chickpea salad with fresh mint, tomato, onion, and tangy lime spice.',
        price: 169,
        serving: '250 g bowl',
        cal: 240,
        pro: 11,
        carbs: 34,
        fat: 6,
        fibre: 8,
        diet: 'vegan',
        prep: 10,
        avail: 1,
        popular: 0,
        tags: 'Low-Calorie Foods,Snacks,Salads,Vegetarian',
        rating: 4.5,
        ingredients: ['Chickpeas', 'Cucumber', 'Tomato', 'Onion', 'Mint & Coriander', 'Olive Oil'],
      },

      // Spice Craft Kitchen (North Indian, Lunch, Dinner, Vegetarian)
      {
        rest: 'Spice Craft Kitchen',
        cat: 'North Indian',
        name: 'Paneer Rice Bowl',
        img: FOOD_IMAGES['Paneer Rice Bowl'],
        desc: 'Charred tikka-spiced paneer cubes over saffron basmati rice with kachumber salad and mint chutney.',
        price: 259,
        serving: '380 g bowl',
        cal: 540,
        pro: 26,
        carbs: 54,
        fat: 23,
        fibre: 5,
        diet: 'veg',
        prep: 18,
        avail: 1,
        popular: 1,
        tags: 'North Indian,Lunch,Dinner,High-Protein Foods,Vegetarian',
        rating: 4.8,
        ingredients: ['Paneer', 'Basmati Rice', 'Tomato', 'Cucumber', 'Onion', 'Mint & Coriander', 'Greek Yogurt', 'Indian Spice Blend'],
      },
      {
        rest: 'Spice Craft Kitchen',
        cat: 'Vegetarian',
        name: 'Rajma Brown Rice Bowl',
        img: FOOD_IMAGES['Rajma Brown Rice Bowl'],
        desc: 'Slow-simmered Kashmiri kidney bean curry paired with wholesome brown rice and onion rings.',
        price: 219,
        serving: '360 g bowl',
        cal: 420,
        pro: 16,
        carbs: 68,
        fat: 8,
        fibre: 13,
        diet: 'vegan',
        prep: 16,
        avail: 1,
        popular: 1,
        tags: 'Vegetarian,North Indian,Lunch,Healthy Meals',
        rating: 4.6,
        ingredients: ['Kidney Beans (Rajma)', 'Brown Rice', 'Tomato', 'Onion', 'Indian Spice Blend', 'Olive Oil'],
      },
      {
        rest: 'Spice Craft Kitchen',
        cat: 'North Indian',
        name: 'Dal Tadka & Jeera Rice',
        img: FOOD_IMAGES['Dal Tadka & Jeera Rice'],
        desc: 'Comforting yellow lentils tempered with cumin and light ghee, served alongside aromatic basmati rice.',
        price: 199,
        serving: '340 g combo',
        cal: 410,
        pro: 14,
        carbs: 66,
        fat: 9,
        fibre: 10,
        diet: 'veg',
        prep: 15,
        avail: 1,
        popular: 0,
        tags: 'North Indian,Dinner,Lunch,Vegetarian',
        rating: 4.5,
        ingredients: ['Lentils (Toor Dal)', 'Basmati Rice', 'Tomato', 'Onion', 'Butter / Ghee', 'Indian Spice Blend'],
      },
      {
        rest: 'Spice Craft Kitchen',
        cat: 'Fast Food',
        name: 'Paneer Wrap',
        img: FOOD_IMAGES['Paneer Wrap'],
        desc: 'Grilled spiced paneer, crisp lettuce, sliced onion, bell pepper, and mint yogurt rolled inside whole wheat wrap.',
        price: 179,
        serving: '240 g wrap',
        cal: 395,
        pro: 20,
        carbs: 38,
        fat: 17,
        fibre: 5,
        diet: 'veg',
        prep: 14,
        avail: 1,
        popular: 1,
        tags: 'Fast Food,Snacks,North Indian,Vegetarian',
        rating: 4.6,
        ingredients: ['Paneer', 'Whole Wheat Wrap', 'Lettuce', 'Onion', 'Bell Pepper', 'Greek Yogurt', 'Mint & Coriander'],
      },
      {
        rest: 'Spice Craft Kitchen',
        cat: 'Dinner',
        name: 'Palak Paneer Light',
        img: FOOD_IMAGES['Palak Paneer Light'],
        desc: 'Velvety blended spinach gravy with low-fat cottage cheese cubes and subtle roasted spices.',
        price: 239,
        serving: '300 g portion',
        cal: 325,
        pro: 21,
        carbs: 15,
        fat: 20,
        fibre: 6,
        diet: 'veg',
        prep: 19,
        avail: 1,
        popular: 0,
        tags: 'Dinner,North Indian,Low-Calorie Foods,Vegetarian',
        rating: 4.7,
        ingredients: ['Spinach', 'Paneer', 'Onion', 'Tomato', 'Butter / Ghee', 'Indian Spice Blend'],
      },
      {
        rest: 'Spice Craft Kitchen',
        cat: 'Snacks',
        name: 'Roasted Masala Chickpeas',
        img: FOOD_IMAGES['Roasted Masala Chickpeas'],
        desc: 'Crunchy oven-roasted chickpeas tossed with turmeric, chaat spices, and fresh chopped coriander.',
        price: 129,
        serving: '150 g cup',
        cal: 210,
        pro: 10,
        carbs: 31,
        fat: 5,
        fibre: 8,
        diet: 'vegan',
        prep: 8,
        avail: 1,
        popular: 0,
        tags: 'Snacks,Low-Calorie Foods,Vegetarian',
        rating: 4.4,
        ingredients: ['Chickpeas', 'Indian Spice Blend', 'Mint & Coriander', 'Olive Oil'],
      },

      // Dakshin Tiffin House (South Indian, Breakfast, Vegetarian)
      {
        rest: 'Dakshin Tiffin House',
        cat: 'South Indian',
        name: 'Masala Dosa',
        img: FOOD_IMAGES['Masala Dosa'],
        desc: 'Crisp golden fermented rice-lentil crepe filled with spiced potato masala, served with vegetable sambar and chutneys.',
        price: 139,
        serving: '1 dosa + sides',
        cal: 385,
        pro: 9,
        carbs: 62,
        fat: 11,
        fibre: 6,
        diet: 'veg',
        prep: 12,
        avail: 1,
        popular: 1,
        tags: 'South Indian,Breakfast,Vegetarian',
        rating: 4.9,
        ingredients: ['Urad Dal & Rice Batter', 'Potato', 'Onion', 'Coconut', 'Lentils (Toor Dal)', 'Butter / Ghee'],
      },
      {
        rest: 'Dakshin Tiffin House',
        cat: 'Breakfast',
        name: 'Idli and Sambar',
        img: FOOD_IMAGES['Idli and Sambar'],
        desc: 'Three fluffy steamed rice-lentil cakes served piping hot with lentil vegetable sambar and coconut chutney.',
        price: 99,
        serving: '3 idlis + 180 ml sambar',
        cal: 265,
        pro: 10,
        carbs: 48,
        fat: 3,
        fibre: 6,
        diet: 'vegan',
        prep: 8,
        avail: 1,
        popular: 1,
        tags: 'Breakfast,South Indian,Low-Calorie Foods,Vegetarian',
        rating: 4.8,
        ingredients: ['Urad Dal & Rice Batter', 'Lentils (Toor Dal)', 'Tomato', 'Coconut', 'Indian Spice Blend'],
      },
      {
        rest: 'Dakshin Tiffin House',
        cat: 'South Indian',
        name: 'Pesarattu Moong Dosa',
        img: FOOD_IMAGES['Pesarattu Moong Dosa'],
        desc: 'High-protein green lentil crepe garnished with chopped onion and ginger chutney.',
        price: 149,
        serving: '1 large crepe + chutney',
        cal: 295,
        pro: 15,
        carbs: 44,
        fat: 6,
        fibre: 8,
        diet: 'vegan',
        prep: 14,
        avail: 1,
        popular: 0,
        tags: 'South Indian,Breakfast,High-Protein Foods,Low-Calorie Foods,Vegetarian',
        rating: 4.6,
        ingredients: ['Lentils (Toor Dal)', 'Onion', 'Mint & Coriander', 'Coconut', 'Indian Spice Blend'],
      },
      {
        rest: 'Dakshin Tiffin House',
        cat: 'Breakfast',
        name: 'Ragi Millet Idli Plate',
        img: FOOD_IMAGES['Ragi Millet Idli Plate'],
        desc: 'Nutrient-dense finger millet steamed idlis rich in calcium and fibre, paired with sambar.',
        price: 119,
        serving: '3 idlis + sambar',
        cal: 250,
        pro: 9,
        carbs: 46,
        fat: 3,
        fibre: 9,
        diet: 'vegan',
        prep: 10,
        avail: 1,
        popular: 0,
        tags: 'Breakfast,South Indian,Low-Calorie Foods,Healthy Meals,Vegetarian',
        rating: 4.7,
        ingredients: ['Urad Dal & Rice Batter', 'Lentils (Toor Dal)', 'Coconut', 'Indian Spice Blend'],
      },
      {
        rest: 'Dakshin Tiffin House',
        cat: 'Lunch',
        name: 'South Indian Mini Meals',
        img: FOOD_IMAGES['South Indian Mini Meals'],
        desc: 'Balanced platter with steamed brown rice, sambar, spinach stir-fry, cucumber salad, and curd.',
        price: 209,
        serving: '420 g platter',
        cal: 460,
        pro: 15,
        carbs: 74,
        fat: 11,
        fibre: 10,
        diet: 'veg',
        prep: 15,
        avail: 1,
        popular: 0,
        tags: 'Lunch,South Indian,Healthy Meals,Vegetarian',
        rating: 4.7,
        ingredients: ['Brown Rice', 'Lentils (Toor Dal)', 'Spinach', 'Cucumber', 'Greek Yogurt', 'Coconut'],
      },

      // Deccan Biryani & Grill (Non-Vegetarian, High-Protein, Dinner, Lunch)
      {
        rest: 'Deccan Biryani & Grill',
        cat: 'Non-Vegetarian',
        name: 'Chicken Biryani',
        img: FOOD_IMAGES['Chicken Biryani'],
        desc: 'Aromatic saffron basmati rice slow-cooked with spiced tender chicken, fresh mint, caramelized onion, and cucumber raita.',
        price: 299,
        serving: '440 g bowl + raita',
        cal: 620,
        pro: 34,
        carbs: 68,
        fat: 22,
        fibre: 4,
        diet: 'non_veg',
        prep: 22,
        avail: 1,
        popular: 1,
        tags: 'Non-Vegetarian,Lunch,Dinner,High-Protein Foods',
        rating: 4.8,
        ingredients: ['Chicken Breast', 'Basmati Rice', 'Onion', 'Mint & Coriander', 'Greek Yogurt', 'Butter / Ghee', 'Indian Spice Blend'],
      },
      {
        rest: 'Deccan Biryani & Grill',
        cat: 'High-Protein Foods',
        name: 'Grilled Chicken Skewers',
        img: FOOD_IMAGES['Grilled Chicken Skewers'],
        desc: 'Char-grilled lean chicken tikka skewers served with crisp onion, cucumber, and fresh mint chutney.',
        price: 279,
        serving: '260 g portion',
        cal: 335,
        pro: 42,
        carbs: 8,
        fat: 14,
        fibre: 2,
        diet: 'non_veg',
        prep: 18,
        avail: 1,
        popular: 1,
        tags: 'High-Protein Foods,Low-Calorie Foods,Snacks,Dinner,Non-Vegetarian',
        rating: 4.7,
        ingredients: ['Chicken Breast', 'Greek Yogurt', 'Bell Pepper', 'Onion', 'Mint & Coriander', 'Indian Spice Blend'],
      },
      {
        rest: 'Deccan Biryani & Grill',
        cat: 'Non-Vegetarian',
        name: 'Pepper Garlic Prawn Bowl',
        img: FOOD_IMAGES['Pepper Garlic Prawn Bowl'],
        desc: 'Juicy coastal prawns tossed in cracked pepper and olive oil over steamed basmati rice and greens.',
        price: 369,
        serving: '340 g bowl',
        cal: 410,
        pro: 35,
        carbs: 42,
        fat: 11,
        fibre: 3,
        diet: 'non_veg',
        prep: 20,
        avail: 1,
        popular: 0,
        tags: 'Non-Vegetarian,High-Protein Foods,Dinner,Lunch',
        rating: 4.6,
        ingredients: ['Prawns', 'Basmati Rice', 'Spinach', 'Bell Pepper', 'Olive Oil', 'Indian Spice Blend'],
      },
      {
        rest: 'Deccan Biryani & Grill',
        cat: 'Dinner',
        name: 'Egg Fried Brown Rice',
        img: FOOD_IMAGES['Egg Fried Brown Rice'],
        desc: 'Wok-tossed whole grain brown rice with scrambled free-range eggs, spring onion, bell pepper, and light soy.',
        price: 219,
        serving: '350 g bowl',
        cal: 445,
        pro: 19,
        carbs: 54,
        fat: 16,
        fibre: 6,
        diet: 'eggetarian',
        prep: 15,
        avail: 1,
        popular: 0,
        tags: 'Dinner,Lunch,Non-Vegetarian',
        rating: 4.5,
        ingredients: ['Eggs', 'Brown Rice', 'Bell Pepper', 'Onion', 'Soy Sauce', 'Olive Oil'],
      },
      {
        rest: 'Deccan Biryani & Grill',
        cat: 'Lunch',
        name: 'Smoked Chicken Wrap',
        img: FOOD_IMAGES['Smoked Chicken Wrap'],
        desc: 'Tender grilled chicken strips wrapped with crunchy lettuce, tomato, and light yogurt herb dressing.',
        price: 229,
        serving: '250 g wrap',
        cal: 410,
        pro: 32,
        carbs: 36,
        fat: 14,
        fibre: 4,
        diet: 'non_veg',
        prep: 14,
        avail: 1,
        popular: 0,
        tags: 'Lunch,Fast Food,High-Protein Foods,Non-Vegetarian',
        rating: 4.6,
        ingredients: ['Chicken Breast', 'Whole Wheat Wrap', 'Lettuce', 'Tomato', 'Greek Yogurt'],
      },

      // Pulse & Blend Bar (Beverages, Breakfast, Desserts, Low-Calorie)
      {
        rest: 'Pulse & Blend Bar',
        cat: 'Beverages',
        name: 'Protein Smoothie',
        img: FOOD_IMAGES['Protein Smoothie'],
        desc: 'Thick berry-banana blend with whey protein isolate, rolled oats, chia seeds, milk, and sliced almonds.',
        price: 199,
        serving: '400 ml glass',
        cal: 330,
        pro: 28,
        carbs: 36,
        fat: 8,
        fibre: 7,
        diet: 'veg',
        prep: 7,
        avail: 1,
        popular: 1,
        tags: 'Beverages,High-Protein Foods,Breakfast,Snacks,Vegetarian',
        rating: 4.9,
        ingredients: ['Whey Protein Isolate', 'Mixed Berries', 'Banana', 'Milk', 'Rolled Oats', 'Chia Seeds', 'Almonds'],
      },
      {
        rest: 'Pulse & Blend Bar',
        cat: 'Breakfast',
        name: 'Oats Bowl',
        img: FOOD_IMAGES['Oats Bowl'],
        desc: 'Warm rolled oats cooked in milk and topped with ripe banana, mixed berries, chia seeds, and roasted almonds.',
        price: 179,
        serving: '320 g bowl',
        cal: 360,
        pro: 13,
        carbs: 54,
        fat: 11,
        fibre: 9,
        diet: 'veg',
        prep: 10,
        avail: 1,
        popular: 1,
        tags: 'Breakfast,Healthy Meals,Vegetarian',
        rating: 4.7,
        ingredients: ['Rolled Oats', 'Milk', 'Banana', 'Mixed Berries', 'Chia Seeds', 'Almonds'],
      },
      {
        rest: 'Pulse & Blend Bar',
        cat: 'Low-Calorie Foods',
        name: 'Fruit Bowl',
        img: FOOD_IMAGES['Fruit Bowl'],
        desc: 'Freshly cut seasonal fruits — apple, papaya, melon, and pomegranate — finished with a sprinkle of chia seeds.',
        price: 149,
        serving: '300 g bowl',
        cal: 165,
        pro: 3,
        carbs: 38,
        fat: 2,
        fibre: 7,
        diet: 'vegan',
        prep: 6,
        avail: 1,
        popular: 1,
        tags: 'Low-Calorie Foods,Breakfast,Snacks,Vegetarian',
        rating: 4.6,
        ingredients: ['Seasonal Fruit Mix', 'Chia Seeds'],
      },
      {
        rest: 'Pulse & Blend Bar',
        cat: 'Beverages',
        name: 'Peanut Banana Power Shake',
        img: FOOD_IMAGES['Peanut Banana Power Shake'],
        desc: 'Rich muscle-gain shake blending roasted peanut butter, ripe banana, rolled oats, and chilled milk.',
        price: 189,
        serving: '400 ml glass',
        cal: 465,
        pro: 20,
        carbs: 52,
        fat: 20,
        fibre: 6,
        diet: 'veg',
        prep: 6,
        avail: 1,
        popular: 0,
        tags: 'Beverages,High-Protein Foods,Snacks,Vegetarian',
        rating: 4.7,
        ingredients: ['Peanuts', 'Banana', 'Rolled Oats', 'Milk'],
      },
      {
        rest: 'Pulse & Blend Bar',
        cat: 'Desserts',
        name: 'Berry Yogurt Parfait',
        img: FOOD_IMAGES['Berry Yogurt Parfait'],
        desc: 'Layered strained Greek yogurt, juicy mixed berries, toasted oats, and crunchy sliced almonds.',
        price: 169,
        serving: '220 g cup',
        cal: 265,
        pro: 16,
        carbs: 28,
        fat: 9,
        fibre: 5,
        diet: 'veg',
        prep: 6,
        avail: 1,
        popular: 0,
        tags: 'Desserts,Snacks,Low-Calorie Foods,Vegetarian',
        rating: 4.8,
        ingredients: ['Greek Yogurt', 'Mixed Berries', 'Rolled Oats', 'Almonds'],
      },
      {
        rest: 'Pulse & Blend Bar',
        cat: 'Desserts',
        name: 'Cashew Chia Pudding',
        img: FOOD_IMAGES['Cashew Chia Pudding'],
        desc: 'Chilled creamy chia pudding layered with roasted cashew crumble and sliced fresh banana.',
        price: 159,
        serving: '200 g jar',
        cal: 295,
        pro: 9,
        carbs: 31,
        fat: 15,
        fibre: 8,
        diet: 'veg',
        prep: 5,
        avail: 1,
        popular: 0,
        tags: 'Desserts,Snacks,Vegetarian',
        rating: 4.5,
        ingredients: ['Chia Seeds', 'Milk', 'Cashews', 'Banana'],
      },

      // Hearth & Grain Café (Fast Food, Snacks, Breakfast)
      {
        rest: 'Hearth & Grain Café',
        cat: 'Fast Food',
        name: 'Vegetable Burger',
        img: FOOD_IMAGES['Vegetable Burger'],
        desc: 'Crispy spiced potato patty stacked with fresh tomato, onion, lettuce, aged cheddar cheese, and creamy mayonnaise inside a soft whole wheat bun.',
        price: 159,
        serving: '230 g burger',
        cal: 420,
        pro: 11,
        carbs: 48,
        fat: 20,
        fibre: 5,
        diet: 'eggetarian',
        prep: 14,
        avail: 1,
        popular: 1,
        tags: 'Fast Food,Snacks,Vegetarian',
        rating: 4.5,
        ingredients: ['Whole Wheat Bun', 'Potato', 'Tomato', 'Onion', 'Lettuce', 'Cheddar Cheese', 'Mayonnaise'],
      },
      {
        rest: 'Hearth & Grain Café',
        cat: 'Breakfast',
        name: 'Egg Sandwich',
        img: FOOD_IMAGES['Egg Sandwich'],
        desc: 'Two scrambled free-range eggs with crisp lettuce, sliced tomato, and light cheddar cheese on toasted whole wheat bread.',
        price: 149,
        serving: '210 g sandwich',
        cal: 365,
        pro: 21,
        carbs: 32,
        fat: 17,
        fibre: 5,
        diet: 'eggetarian',
        prep: 11,
        avail: 1,
        popular: 1,
        tags: 'Breakfast,Snacks,High-Protein Foods,Fast Food',
        rating: 4.6,
        ingredients: ['Eggs', 'Whole Wheat Bread', 'Lettuce', 'Tomato', 'Cheddar Cheese'],
      },
      {
        rest: 'Hearth & Grain Café',
        cat: 'Snacks',
        name: 'Grilled Cheese Tomato Toastie',
        img: FOOD_IMAGES['Grilled Cheese Tomato Toastie'],
        desc: 'Melted aged cheddar with fresh vine tomatoes and mild herbs pressed golden on sourdough wheat slices.',
        price: 139,
        serving: '185 g sandwich',
        cal: 345,
        pro: 14,
        carbs: 34,
        fat: 17,
        fibre: 4,
        diet: 'veg',
        prep: 10,
        avail: 1,
        popular: 0,
        tags: 'Snacks,Fast Food,Vegetarian',
        rating: 4.4,
        ingredients: ['Whole Wheat Bread', 'Cheddar Cheese', 'Tomato', 'Butter / Ghee'],
      },
      {
        rest: 'Hearth & Grain Café',
        cat: 'Fast Food',
        name: 'Avocado Egg Toast',
        img: FOOD_IMAGES['Avocado Egg Toast'],
        desc: 'Mashed creamy avocado on toasted whole grain bread topped with soft-boiled egg and sesame sprinkle.',
        price: 199,
        serving: '200 g serving',
        cal: 380,
        pro: 15,
        carbs: 28,
        fat: 23,
        fibre: 7,
        diet: 'eggetarian',
        prep: 10,
        avail: 1,
        popular: 0,
        tags: 'Breakfast,Snacks,Healthy Meals',
        rating: 4.7,
        ingredients: ['Whole Wheat Bread', 'Avocado', 'Eggs', 'Sesame Seeds & Tahini'],
      },
    ];

    const insertFood = db.prepare(
      `INSERT INTO food_items (
        restaurant_id, category_id, name, image_url, description, price, serving_size,
        calories, protein_g, carbs_g, fats_g, fibre_g, diet_type, prep_time_min,
        is_available, is_popular, is_sample_nutrition, secondary_tags, rating
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    );
    const insertFoodIng = db.prepare(
      `INSERT OR IGNORE INTO food_ingredients (food_id, ingredient_id, quantity_note) VALUES (?, ?, ?)`,
    );
    const insertFoodAlg = db.prepare(
      `INSERT OR IGNORE INTO food_allergens (food_id, allergen_id) VALUES (?, ?)`,
    );
    const getIngAllergen = db.prepare(`SELECT allergen_id FROM ingredients WHERE id = ?`);

    const foodMap = new Map<string, number>();
    for (const f of foods) {
      const restId = restMap.get(f.rest)!;
      const catId = catMap.get(f.cat)!;
      const foodId = Number(
        insertFood.run(
          restId,
          catId,
          f.name,
          FOOD_IMAGES[f.name] || f.img,
          f.desc,
          f.price,
          f.serving,
          f.cal,
          f.pro,
          f.carbs,
          f.fat,
          f.fibre,
          f.diet,
          f.prep,
          f.avail,
          f.popular,
          f.tags,
          f.rating,
        ).lastInsertRowid,
      );
      foodMap.set(f.name, foodId);

      for (const ingName of f.ingredients) {
        const ingId = ingMap.get(ingName);
        if (!ingId) continue;
        insertFoodIng.run(foodId, ingId, 'Standard serving');
        const row = getIngAllergen.get(ingId) as { allergen_id: number | null } | undefined;
        if (row?.allergen_id) {
          insertFoodAlg.run(foodId, row.allergen_id);
        }
      }
      if (f.extraAllergens) {
        for (const alg of f.extraAllergens) {
          const aid = allergenMap.get(alg);
          if (aid) insertFoodAlg.run(foodId, aid);
        }
      }
    }

    // 7. Seed Global Food Customizations
    const insertCust = db.prepare(
      `INSERT INTO food_customization (food_id, label, extra_price, extra_calories, extra_protein_g, extra_carbs_g, extra_fats_g, extra_fibre_g, is_global)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    insertCust.run(null, 'Extra Protein Add-On', 60, 110, 18, 1, 2, 0, 1);
    insertCust.run(null, 'Less Oil / Light Prep', 0, -45, 0, 0, -5, 0, 1);
    insertCust.run(null, 'Extra Fresh Veggies', 35, 30, 2, 5, 0, 3, 1);
    insertCust.run(null, 'No Onion / Mild Spice', 0, 0, 0, 0, 0, 0, 1);

    // 8. Seed Coupons
    const insertCoupon = db.prepare(
      `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount, is_active, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, '2027-12-31')`,
    );
    insertCoupon.run('SMART10', '10% off orders above ₹250', 'percent', 10, 250, 100);
    insertCoupon.run('FIT20', '20% off healthy orders above ₹400', 'percent', 20, 400, 150);
    insertCoupon.run('FIRST50', 'Flat ₹50 off your order above ₹199', 'flat', 50, 199, 50);
    insertCoupon.run('GREEN15', '15% off orders above ₹300', 'percent', 15, 300, 120);

    // 9. Seed Sample Public Reviews
    const insertReview = db.prepare(
      `INSERT INTO reviews (user_id, restaurant_id, food_id, rating, comment) VALUES (?, ?, ?, ?, ?)`,
    );
    insertReview.run(
      sampleReviewerA,
      restMap.get('GreenFork Kitchen')!,
      foodMap.get('Herb Grilled Chicken Plate')!,
      5,
      'Clear macro breakdown and genuinely fresh broccoli and quinoa. Makes logging post-workout lunch effortless.',
    );
    insertReview.run(
      sampleReviewerB,
      restMap.get('Dakshin Tiffin House')!,
      foodMap.get('Masala Dosa')!,
      5,
      'Arrived crisp with steaming sambar and fresh coconut chutney. My regular Sunday morning pick.',
    );
    insertReview.run(
      sampleReviewerA,
      restMap.get('Pulse & Blend Bar')!,
      foodMap.get('Protein Smoothie')!,
      5,
      'Balanced sweetness with real berries and oats, and I appreciate seeing the dairy and almond warnings upfront.',
    );
    insertReview.run(
      sampleReviewerB,
      restMap.get('Spice Craft Kitchen')!,
      foodMap.get('Paneer Rice Bowl')!,
      4,
      'Generous charred paneer portion with bright mint chutney. Filling without feeling too heavy.',
    );

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
