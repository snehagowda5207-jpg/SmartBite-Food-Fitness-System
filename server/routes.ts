import crypto from 'node:crypto';
import express, { type Response } from 'express';
import { db } from './db.ts';
import {
  attachAuth,
  createSession,
  destroySession,
  hashPassword,
  requireAdmin,
  requireAuth,
  requireCsrfForCookieMutations,
  safeCompareStrings,
  verifyPassword,
  type AuthedRequest,
} from './auth.ts';
import {
  calculateNutritionTargets,
  roundMacro,
  type ActivityLevel,
  type FitnessGoal,
} from './nutritionCalc.ts';
import {
  getGeminiRecommendations,
  getRuleBasedRecommendations,
  type CandidateFood,
} from './recommendations.ts';

export const apiRouter = express.Router();

apiRouter.use(attachAuth);
apiRouter.use(requireCsrfForCookieMutations);

// --- Helper functions ---

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function getUserAllergenIds(userId: number): number[] {
  const rows = db
    .prepare('SELECT allergen_id FROM user_allergy_preferences WHERE user_id = ?')
    .all(userId) as Array<{ allergen_id: number }>;
  return rows.map((r) => r.allergen_id);
}

function getUserAllergenNames(userId: number): string[] {
  const rows = db
    .prepare(
      `SELECT a.name FROM user_allergy_preferences uap
       JOIN allergens a ON a.id = uap.allergen_id
       WHERE uap.user_id = ?`,
    )
    .all(userId) as Array<{ name: string }>;
  return rows.map((r) => r.name);
}

function getOrCreateCartId(userId: number): number {
  const existing = db
    .prepare('SELECT id FROM carts WHERE user_id = ?')
    .get(userId) as { id: number } | undefined;
  if (existing) return existing.id;
  return Number(db.prepare('INSERT INTO carts (user_id) VALUES (?)').run(userId).lastInsertRowid);
}

function hydrateFoods(rawRows: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  if (rawRows.length === 0) return [];
  const algStmt = db.prepare(
    `SELECT a.id, a.name, a.severity_note
     FROM food_allergens fa
     JOIN allergens a ON a.id = fa.allergen_id
     WHERE fa.food_id = ?`,
  );
  const ingStmt = db.prepare(
    `SELECT i.id, i.name, i.category, i.ingredient_type, i.description, i.calories_per_100g, i.protein_per_100g, fi.quantity_note
     FROM food_ingredients fi
     JOIN ingredients i ON i.id = fi.ingredient_id
     WHERE fi.food_id = ?`,
  );
  return rawRows.map((row) => {
    const id = Number(row.id);
    return {
      ...row,
      allergens: algStmt.all(id),
      ingredients: ingStmt.all(id),
    };
  });
}

function getAllAvailableCandidateFoods(): CandidateFood[] {
  const rows = db
    .prepare(
      `SELECT f.*, r.name AS restaurant_name, r.is_available AS restaurant_available, c.name AS category_name
       FROM food_items f
       JOIN restaurants r ON r.id = f.restaurant_id
       JOIN food_categories c ON c.id = f.category_id
       WHERE f.is_available = 1 AND r.is_available = 1`,
    )
    .all() as Array<Record<string, unknown>>;

  const algStmt = db.prepare(
    `SELECT a.name FROM food_allergens fa
     JOIN allergens a ON a.id = fa.allergen_id
     WHERE fa.food_id = ?`,
  );

  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    restaurant_name: String(r.restaurant_name),
    category_name: String(r.category_name),
    description: String(r.description),
    price: Number(r.price),
    calories: Number(r.calories),
    protein_g: Number(r.protein_g),
    carbs_g: Number(r.carbs_g),
    fats_g: Number(r.fats_g),
    fibre_g: Number(r.fibre_g),
    diet_type: String(r.diet_type),
    image_url: String(r.image_url),
    rating: Number(r.rating),
    secondary_tags: String(r.secondary_tags || ''),
    allergens: (algStmt.all(Number(r.id)) as Array<{ name: string }>).map((a) => a.name),
  }));
}

function getUserFullPayload(userId: number) {
  const user = db
    .prepare(
      'SELECT id, full_name, email, phone, role, is_active, created_at FROM users WHERE id = ?',
    )
    .get(userId) as Record<string, unknown> | undefined;
  if (!user) return null;

  const profile = db
    .prepare('SELECT * FROM user_profiles WHERE user_id = ?')
    .get(userId) as Record<string, unknown> | undefined;
  const addresses = db
    .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
    .all(userId);
  const allergies = db
    .prepare(
      `SELECT a.id, a.name, a.severity_note
       FROM user_allergy_preferences uap
       JOIN allergens a ON a.id = uap.allergen_id
       WHERE uap.user_id = ?
       ORDER BY a.name`,
    )
    .all(userId);
  return { user, profile: profile || null, addresses, allergies };
}

function buildCartResponse(userId: number) {
  const cartId = getOrCreateCartId(userId);
  const userAlgIds = new Set(getUserAllergenIds(userId));
  const rows = db
    .prepare(
      `SELECT ci.id, ci.food_id, ci.quantity, ci.customization_ids, ci.customization_note,
              ci.extra_price, ci.extra_calories, ci.extra_protein_g,
              f.name, f.image_url, f.price, f.serving_size, f.diet_type,
              f.calories, f.protein_g, f.carbs_g, f.fats_g, f.fibre_g, f.is_available,
              r.id AS restaurant_id, r.name AS restaurant_name, r.is_available AS restaurant_available
       FROM cart_items ci
       JOIN food_items f ON f.id = ci.food_id
       JOIN restaurants r ON r.id = f.restaurant_id
       WHERE ci.cart_id = ?
       ORDER BY ci.id DESC`,
    )
    .all(cartId) as Array<Record<string, unknown>>;

  const algStmt = db.prepare(
    `SELECT a.id, a.name FROM food_allergens fa
     JOIN allergens a ON a.id = fa.allergen_id
     WHERE fa.food_id = ?`,
  );

  let subtotal = 0;
  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFats = 0;
  let totalFibre = 0;
  let itemCount = 0;

  const items: Array<Record<string, unknown>> = rows.map((row) => {
    const qty = Number(row.quantity);
    const unitPrice = Number(row.price) + Number(row.extra_price || 0);
    const lineTotal = unitPrice * qty;
    const unitCal = Math.max(0, Number(row.calories) + Number(row.extra_calories || 0));
    const unitPro = Math.max(0, Number(row.protein_g) + Number(row.extra_protein_g || 0));
    const allergens = algStmt.all(Number(row.food_id)) as Array<{ id: number; name: string }>;
    const allergenConflicts = allergens.filter((a) => userAlgIds.has(a.id)).map((a) => a.name);

    subtotal += lineTotal;
    totalCalories += unitCal * qty;
    totalProtein += unitPro * qty;
    totalCarbs += Number(row.carbs_g) * qty;
    totalFats += Number(row.fats_g) * qty;
    totalFibre += Number(row.fibre_g) * qty;
    itemCount += qty;

    return {
      ...row,
      unit_price: roundMacro(unitPrice),
      line_total: roundMacro(lineTotal),
      unit_calories: unitCal,
      unit_protein_g: roundMacro(unitPro),
      allergens,
      allergen_conflicts: allergenConflicts,
    };
  });

  const taxAmount = roundMacro(subtotal * 0.05);
  const deliveryFee = subtotal === 0 ? 0 : subtotal >= 499 ? 0 : 39;

  return {
    items,
    item_count: itemCount,
    subtotal: roundMacro(subtotal),
    tax_amount: taxAmount,
    delivery_fee: deliveryFee,
    estimated_total: roundMacro(subtotal + taxAmount + deliveryFee),
    nutrition: {
      calories: Math.round(totalCalories),
      protein_g: roundMacro(totalProtein),
      carbs_g: roundMacro(totalCarbs),
      fats_g: roundMacro(totalFats),
      fibre_g: roundMacro(totalFibre),
    },
  };
}

// --- 1. AUTHENTICATION & ADMIN CLAIM ---

apiRouter.get('/auth/me', (req: AuthedRequest, res: Response) => {
  if (!req.user) {
    res.json({ authenticated: false, user: null, profile: null, addresses: [], allergies: [] });
    return;
  }
  const payload = getUserFullPayload(req.user.id);
  res.json({ authenticated: true, ...payload });
});

apiRouter.get('/auth/admin-status', (_req, res) => {
  const envConfigured = Boolean(process.env.SMARTBITE_ADMIN_PASSWORD?.trim());
  const dbAdmin = db
    .prepare("SELECT id, email FROM users WHERE role = 'admin' AND is_active = 1 LIMIT 1")
    .get() as { id: number; email: string } | undefined;
  res.json({
    env_passcode_configured: envConfigured,
    admin_claimed: Boolean(dbAdmin),
    needs_first_run_setup: !envConfigured && !dbAdmin,
  });
});

apiRouter.post('/auth/admin-claim', (req: AuthedRequest, res: Response) => {
  const envConfigured = Boolean(process.env.SMARTBITE_ADMIN_PASSWORD?.trim());
  const existingAdmin = db
    .prepare("SELECT id FROM users WHERE role = 'admin' AND is_active = 1 LIMIT 1")
    .get();
  if (envConfigured || existingAdmin) {
    res.status(409).json({ error: 'Admin account is already configured.' });
    return;
  }

  const { full_name, email, password } = req.body || {};
  const cleanName = String(full_name || 'SmartBite Admin').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPass = String(password || '');

  if (!cleanEmail || !cleanEmail.includes('@')) {
    res.status(400).json({ error: 'Please provide a valid admin email address.' });
    return;
  }
  if (cleanPass.length < 8) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
    return;
  }

  const dup = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (dup) {
    res.status(409).json({ error: 'That email is already registered.' });
    return;
  }

  const passHash = hashPassword(cleanPass);
  const result = db
    .prepare(
      `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
       VALUES (?, ?, '', ?, 'admin', 1)`,
    )
    .run(cleanName, cleanEmail, passHash);
  const adminId = Number(result.lastInsertRowid);
  db.prepare(
    `INSERT INTO user_profiles (user_id, food_preference, dietary_preference) VALUES (?, 'All', 'Standard')`,
  ).run(adminId);

  const token = createSession(req, res, adminId);
  res.status(201).json({ token, ...getUserFullPayload(adminId) });
});

apiRouter.post('/auth/register', (req: AuthedRequest, res: Response) => {
  const body = req.body || {};
  const accountType: 'regular' | 'fitness' =
    body.account_type === 'fitness' ? 'fitness' : 'regular';
  const fullName = String(body.full_name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const phone = String(body.phone || '').trim();
  const password = String(body.password || '');
  const confirmPassword = String(body.confirm_password || '');
  const address = String(body.address || '').trim();
  const city = String(body.city || 'Bengaluru').trim();
  const postalCode = String(body.postal_code || '560001').trim();
  const foodPreference = String(body.food_preference || 'All').trim();
  const dietaryPreference = String(body.dietary_preference || 'Standard').trim();
  const dietaryRestrictions = String(body.dietary_restrictions || '').trim();
  const allergyIds: number[] = Array.isArray(body.allergy_ids)
    ? body.allergy_ids.map((n: unknown) => Number(n)).filter((n: number) => Number.isFinite(n))
    : [];

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name is required (at least 2 characters).' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: 'Passwords do not match.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  let targets = {
    daily_calorie_target: 2000,
    daily_protein_target: 80,
    daily_carb_target: 240,
    daily_fat_target: 65,
    daily_fibre_target: 28,
  };
  const age = body.age ? Number(body.age) : null;
  const heightCm = body.height_cm ? Number(body.height_cm) : null;
  const weightKg = body.weight_kg ? Number(body.weight_kg) : null;
  const gender = body.gender ? String(body.gender) : null;
  const fitnessGoal = (body.fitness_goal || 'general_fitness') as FitnessGoal;
  const activityLevel = (body.activity_level || 'moderate') as ActivityLevel;

  if (accountType === 'fitness') {
    const computed = calculateNutritionTargets({
      age: age || 24,
      heightCm: heightCm || 170,
      weightKg: weightKg || 68,
      gender,
      fitnessGoal,
      activityLevel,
    });
    targets = {
      daily_calorie_target: Number(body.daily_calorie_target) || computed.daily_calorie_target,
      daily_protein_target: Number(body.daily_protein_target) || computed.daily_protein_target,
      daily_carb_target: computed.daily_carb_target,
      daily_fat_target: computed.daily_fat_target,
      daily_fibre_target: computed.daily_fibre_target,
    };
  }

  db.exec('BEGIN TRANSACTION;');
  let userId = 0;
  try {
    const passHash = hashPassword(password);
    userId = Number(
      db
        .prepare(
          `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
           VALUES (?, ?, ?, ?, ?, 1)`,
        )
        .run(fullName, email, phone, passHash, accountType).lastInsertRowid,
    );

    db.prepare(
      `INSERT INTO user_profiles (
        user_id, food_preference, dietary_preference, dietary_restrictions,
        age, height_cm, weight_kg, gender, fitness_goal, activity_level,
        daily_calorie_target, daily_protein_target, daily_carb_target, daily_fat_target, daily_fibre_target
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      userId,
      foodPreference,
      dietaryPreference,
      dietaryRestrictions,
      age,
      heightCm,
      weightKg,
      gender,
      accountType === 'fitness' ? fitnessGoal : 'general_fitness',
      accountType === 'fitness' ? activityLevel : 'moderate',
      targets.daily_calorie_target,
      targets.daily_protein_target,
      targets.daily_carb_target,
      targets.daily_fat_target,
      targets.daily_fibre_target,
    );

    if (address) {
      db.prepare(
        `INSERT INTO addresses (user_id, label, street_address, city, postal_code, is_default)
         VALUES (?, 'Primary', ?, ?, ?, 1)`,
      ).run(userId, address, city, postalCode);
    }

    const insertAlg = db.prepare(
      'INSERT OR IGNORE INTO user_allergy_preferences (user_id, allergen_id) VALUES (?, ?)',
    );
    for (const algId of allergyIds) {
      insertAlg.run(userId, algId);
    }

    db.prepare('INSERT INTO carts (user_id) VALUES (?)').run(userId);
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const token = createSession(req, res, userId);
  res.status(201).json({ token, ...getUserFullPayload(userId) });
});

apiRouter.post('/auth/login', (req: AuthedRequest, res: Response) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const adminPortal = Boolean(req.body?.admin_portal);

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  // Env passcode override for admin login when SMARTBITE_ADMIN_PASSWORD is configured
  const envAdminPass = process.env.SMARTBITE_ADMIN_PASSWORD?.trim();
  if (adminPortal && envAdminPass && safeCompareStrings(password, envAdminPass)) {
    let adminUser = db
      .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
      .get() as { id: number } | undefined;
    if (!adminUser) {
      const id = Number(
        db
          .prepare(
            `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
             VALUES ('SmartBite Admin', ?, '', '!env-managed!', 'admin', 1)`,
          )
          .run(email).lastInsertRowid,
      );
      db.prepare('INSERT OR IGNORE INTO user_profiles (user_id) VALUES (?)').run(id);
      adminUser = { id };
    }
    const token = createSession(req, res, adminUser.id);
    res.json({ token, ...getUserFullPayload(adminUser.id) });
    return;
  }

  const user = db
    .prepare('SELECT id, password_hash, role, is_active FROM users WHERE email = ?')
    .get(email) as
    | { id: number; password_hash: string; role: string; is_active: number }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.is_active !== 1) {
    res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    return;
  }
  if (adminPortal && user.role !== 'admin') {
    res.status(403).json({ error: 'This account does not have administrator permissions.' });
    return;
  }

  const token = createSession(req, res, user.id);
  res.json({ token, ...getUserFullPayload(user.id) });
});

apiRouter.post('/auth/logout', (req: AuthedRequest, res: Response) => {
  destroySession(req, res);
  res.json({ ok: true });
});

// --- 2. PROFILE, ALLERGIES & ADDRESSES ---

apiRouter.put('/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const b = req.body || {};

  db.exec('BEGIN TRANSACTION;');
  try {
    if (b.full_name || b.phone !== undefined) {
      db.prepare(
        `UPDATE users SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone), updated_at = datetime('now')
         WHERE id = ?`,
      ).run(
        b.full_name ? String(b.full_name).trim() : null,
        b.phone !== undefined ? String(b.phone).trim() : null,
        userId,
      );
    }

    const existing = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(userId) as
      | Record<string, unknown>
      | undefined;

    const age = b.age !== undefined ? Number(b.age) : (existing?.age as number | null);
    const heightCm =
      b.height_cm !== undefined ? Number(b.height_cm) : (existing?.height_cm as number | null);
    const weightKg =
      b.weight_kg !== undefined ? Number(b.weight_kg) : (existing?.weight_kg as number | null);
    const gender =
      b.gender !== undefined ? String(b.gender) : (existing?.gender as string | null);
    const goal = (b.fitness_goal || existing?.fitness_goal || 'general_fitness') as FitnessGoal;
    const activity = (b.activity_level || existing?.activity_level || 'moderate') as ActivityLevel;

    let calTarget =
      b.daily_calorie_target !== undefined
        ? Number(b.daily_calorie_target)
        : Number(existing?.daily_calorie_target || 2000);
    let proTarget =
      b.daily_protein_target !== undefined
        ? Number(b.daily_protein_target)
        : Number(existing?.daily_protein_target || 80);
    let carbTarget = Number(existing?.daily_carb_target || 240);
    let fatTarget = Number(existing?.daily_fat_target || 65);
    let fibreTarget = Number(existing?.daily_fibre_target || 28);

    if (b.recalculate_targets && age && heightCm && weightKg) {
      const calc = calculateNutritionTargets({
        age,
        heightCm,
        weightKg,
        gender,
        fitnessGoal: goal,
        activityLevel: activity,
      });
      calTarget = calc.daily_calorie_target;
      proTarget = calc.daily_protein_target;
      carbTarget = calc.daily_carb_target;
      fatTarget = calc.daily_fat_target;
      fibreTarget = calc.daily_fibre_target;
    }

    db.prepare(
      `INSERT INTO user_profiles (
        user_id, food_preference, dietary_preference, dietary_restrictions,
        age, height_cm, weight_kg, gender, fitness_goal, activity_level,
        daily_calorie_target, daily_protein_target, daily_carb_target, daily_fat_target, daily_fibre_target, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(user_id) DO UPDATE SET
        food_preference = excluded.food_preference,
        dietary_preference = excluded.dietary_preference,
        dietary_restrictions = excluded.dietary_restrictions,
        age = excluded.age,
        height_cm = excluded.height_cm,
        weight_kg = excluded.weight_kg,
        gender = excluded.gender,
        fitness_goal = excluded.fitness_goal,
        activity_level = excluded.activity_level,
        daily_calorie_target = excluded.daily_calorie_target,
        daily_protein_target = excluded.daily_protein_target,
        daily_carb_target = excluded.daily_carb_target,
        daily_fat_target = excluded.daily_fat_target,
        daily_fibre_target = excluded.daily_fibre_target,
        updated_at = datetime('now')`,
    ).run(
      userId,
      String(b.food_preference ?? existing?.food_preference ?? 'All'),
      String(b.dietary_preference ?? existing?.dietary_preference ?? 'Standard'),
      String(b.dietary_restrictions ?? existing?.dietary_restrictions ?? ''),
      age || null,
      heightCm || null,
      weightKg || null,
      gender || null,
      goal,
      activity,
      Math.max(1000, Math.round(calTarget)),
      Math.max(30, Math.round(proTarget)),
      Math.max(50, Math.round(carbTarget)),
      Math.max(20, Math.round(fatTarget)),
      Math.max(15, Math.round(fibreTarget)),
    );

    if (b.upgrade_to_fitness && req.user!.role === 'regular') {
      db.prepare("UPDATE users SET role = 'fitness' WHERE id = ?").run(userId);
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  res.json(getUserFullPayload(userId));
});

apiRouter.put('/allergies', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const ids: number[] = Array.isArray(req.body?.allergen_ids)
    ? req.body.allergen_ids.map((n: unknown) => Number(n)).filter((n: number) => Number.isFinite(n))
    : [];

  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare('DELETE FROM user_allergy_preferences WHERE user_id = ?').run(userId);
    const ins = db.prepare(
      'INSERT OR IGNORE INTO user_allergy_preferences (user_id, allergen_id) VALUES (?, ?)',
    );
    for (const id of ids) ins.run(userId, id);
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const allergies = db
    .prepare(
      `SELECT a.id, a.name, a.severity_note
       FROM user_allergy_preferences uap
       JOIN allergens a ON a.id = uap.allergen_id
       WHERE uap.user_id = ?`,
    )
    .all(userId);
  res.json({ allergies });
});

apiRouter.post('/addresses', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const label = String(req.body?.label || 'Home').trim();
  const street = String(req.body?.street_address || '').trim();
  const city = String(req.body?.city || 'Bengaluru').trim();
  const postal = String(req.body?.postal_code || '560001').trim();
  const isDefault = req.body?.is_default ? 1 : 0;

  if (!street) {
    res.status(400).json({ error: 'Street address is required.' });
    return;
  }
  if (isDefault) {
    db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(userId);
  }
  db.prepare(
    `INSERT INTO addresses (user_id, label, street_address, city, postal_code, is_default)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(userId, label, street, city, postal, isDefault);
  const addresses = db
    .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
    .all(userId);
  res.status(201).json({ addresses });
});

apiRouter.delete('/addresses/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(
    Number(req.params.id),
    req.user!.id,
  );
  res.json({ ok: true });
});

// --- 3. CATALOG: RESTAURANTS, CATEGORIES, FOODS, INGREDIENTS, ALLERGENS ---

apiRouter.get('/allergens', (_req, res) => {
  res.json({ allergens: db.prepare('SELECT * FROM allergens ORDER BY name').all() });
});

apiRouter.get('/categories', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.*, COUNT(f.id) AS item_count
       FROM food_categories c
       LEFT JOIN food_items f ON f.category_id = c.id
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`,
    )
    .all();
  res.json({ categories: rows });
});

apiRouter.get('/ingredients', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT i.*, a.name AS allergen_name, s.source_name, s.origin_region
       FROM ingredients i
       LEFT JOIN allergens a ON a.id = i.allergen_id
       LEFT JOIN ingredient_sources s ON s.ingredient_id = i.id
       ORDER BY i.category, i.name`,
    )
    .all();
  res.json({ ingredients: rows });
});

apiRouter.get('/customizations', (_req, res) => {
  const rows = db.prepare('SELECT * FROM food_customization WHERE is_global = 1 ORDER BY id').all();
  res.json({ customizations: rows });
});

apiRouter.get('/restaurants', (req, res) => {
  const search = String(req.query.search || '').trim();
  const category = String(req.query.category || '').trim();
  const availability = String(req.query.availability || 'all').trim();

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (search) {
    clauses.push('(r.name LIKE ? OR r.description LIKE ? OR r.category LIKE ? OR r.address LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (category && category !== 'All') {
    clauses.push('r.category = ?');
    params.push(category);
  }
  if (availability === 'open') {
    clauses.push('r.is_available = 1');
  } else if (availability === 'closed') {
    clauses.push('r.is_available = 0');
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT r.*, COUNT(f.id) AS dish_count
       FROM restaurants r
       LEFT JOIN food_items f ON f.restaurant_id = r.id
       ${where}
       GROUP BY r.id
       ORDER BY r.is_available DESC, r.rating DESC`,
    )
    .all(...params);
  res.json({ restaurants: rows });
});

apiRouter.get('/restaurants/:id', (req, res) => {
  const id = Number(req.params.id);
  const restaurant = db.prepare('SELECT * FROM restaurants WHERE id = ?').get(id);
  if (!restaurant) {
    res.status(404).json({ error: 'Restaurant not found.' });
    return;
  }
  const foodRows = db
    .prepare(
      `SELECT f.*, r.name AS restaurant_name, r.is_available AS restaurant_available, c.name AS category_name
       FROM food_items f
       JOIN restaurants r ON r.id = f.restaurant_id
       JOIN food_categories c ON c.id = f.category_id
       WHERE f.restaurant_id = ?
       ORDER BY f.is_popular DESC, f.name ASC`,
    )
    .all(id) as Array<Record<string, unknown>>;

  const reviews = db
    .prepare(
      `SELECT rv.*, u.full_name AS author_name, f.name AS food_name
       FROM reviews rv
       JOIN users u ON u.id = rv.user_id
       LEFT JOIN food_items f ON f.id = rv.food_id
       WHERE rv.restaurant_id = ?
       ORDER BY rv.created_at DESC`,
    )
    .all(id);

  res.json({ restaurant, menu: hydrateFoods(foodRows), reviews });
});

apiRouter.get('/foods', (req, res) => {
  const search = String(req.query.search || '').trim();
  const category = String(req.query.category || '').trim();
  const diet = String(req.query.diet || '').trim();
  const restaurantId = req.query.restaurant_id ? Number(req.query.restaurant_id) : null;
  const popular = req.query.popular === '1';
  const maxCalories = req.query.max_calories ? Number(req.query.max_calories) : null;
  const minProtein = req.query.min_protein ? Number(req.query.min_protein) : null;
  const sort = String(req.query.sort || 'popular');

  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (search) {
    clauses.push('(f.name LIKE ? OR f.description LIKE ? OR r.name LIKE ? OR f.secondary_tags LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (category && category !== 'All') {
    clauses.push('(c.name = ? OR f.secondary_tags LIKE ?)');
    params.push(category, `%${category}%`);
  }
  if (diet && diet !== 'all') {
    if (diet === 'veg') {
      clauses.push("f.diet_type IN ('veg', 'vegan')");
    } else if (diet === 'vegan') {
      clauses.push("f.diet_type = 'vegan'");
    } else if (diet === 'non_veg') {
      clauses.push("f.diet_type = 'non_veg'");
    } else if (diet === 'eggetarian') {
      clauses.push("f.diet_type = 'eggetarian'");
    }
  }
  if (restaurantId) {
    clauses.push('f.restaurant_id = ?');
    params.push(restaurantId);
  }
  if (popular) {
    clauses.push('f.is_popular = 1');
  }
  if (maxCalories && Number.isFinite(maxCalories)) {
    clauses.push('f.calories <= ?');
    params.push(maxCalories);
  }
  if (minProtein && Number.isFinite(minProtein)) {
    clauses.push('f.protein_g >= ?');
    params.push(minProtein);
  }

  let orderBy = 'f.is_popular DESC, f.rating DESC';
  if (sort === 'price_asc') orderBy = 'f.price ASC';
  else if (sort === 'price_desc') orderBy = 'f.price DESC';
  else if (sort === 'protein_desc') orderBy = 'f.protein_g DESC';
  else if (sort === 'calories_asc') orderBy = 'f.calories ASC';

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT f.*, r.name AS restaurant_name, r.is_available AS restaurant_available,
              r.delivery_time_min, c.name AS category_name
       FROM food_items f
       JOIN restaurants r ON r.id = f.restaurant_id
       JOIN food_categories c ON c.id = f.category_id
       ${where}
       ORDER BY ${orderBy}`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  res.json({ foods: hydrateFoods(rows) });
});

apiRouter.get('/foods/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db
    .prepare(
      `SELECT f.*, r.name AS restaurant_name, r.address AS restaurant_address,
              r.is_available AS restaurant_available, r.rating AS restaurant_rating,
              r.delivery_time_min, c.name AS category_name
       FROM food_items f
       JOIN restaurants r ON r.id = f.restaurant_id
       JOIN food_categories c ON c.id = f.category_id
       WHERE f.id = ?`,
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Food item not found.' });
    return;
  }

  const [food] = hydrateFoods([row]);
  const reviews = db
    .prepare(
      `SELECT rv.*, u.full_name AS author_name
       FROM reviews rv
       JOIN users u ON u.id = rv.user_id
       WHERE rv.food_id = ?
       ORDER BY rv.created_at DESC`,
    )
    .all(id);
  const customizations = db
    .prepare('SELECT * FROM food_customization WHERE is_global = 1 OR food_id = ? ORDER BY id')
    .all(id);

  res.json({ food, reviews, customizations });
});

// --- 4. CART & COUPONS ---

apiRouter.get('/cart', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json(buildCartResponse(req.user!.id));
});

apiRouter.post('/cart/items', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const foodId = Number(req.body?.food_id);
  const quantity = Math.max(1, Math.min(20, Number(req.body?.quantity || 1)));
  const customizationIds: number[] = Array.isArray(req.body?.customization_ids)
    ? req.body.customization_ids.map((n: unknown) => Number(n)).filter((n: number) => Number.isFinite(n)).sort((a: number, b: number) => a - b)
    : [];

  const food = db
    .prepare(
      `SELECT f.id, f.is_available, r.is_available AS restaurant_available
       FROM food_items f JOIN restaurants r ON r.id = f.restaurant_id
       WHERE f.id = ?`,
    )
    .get(foodId) as { id: number; is_available: number; restaurant_available: number } | undefined;

  if (!food) {
    res.status(404).json({ error: 'Food item not found.' });
    return;
  }
  if (food.is_available !== 1 || food.restaurant_available !== 1) {
    res.status(400).json({ error: 'This item or its restaurant is currently unavailable.' });
    return;
  }

  let extraPrice = 0;
  let extraCalories = 0;
  let extraProtein = 0;
  const labels: string[] = [];
  if (customizationIds.length > 0) {
    const stmt = db.prepare('SELECT * FROM food_customization WHERE id = ?');
    for (const cid of customizationIds) {
      const c = stmt.get(cid) as
        | { label: string; extra_price: number; extra_calories: number; extra_protein_g: number }
        | undefined;
      if (c) {
        extraPrice += Number(c.extra_price);
        extraCalories += Number(c.extra_calories);
        extraProtein += Number(c.extra_protein_g);
        labels.push(c.label);
      }
    }
  }

  const cartId = getOrCreateCartId(userId);
  const key = customizationIds.join(',');
  const note = labels.join(', ');

  db.prepare(
    `INSERT INTO cart_items (cart_id, food_id, quantity, customization_ids, customization_note, extra_price, extra_calories, extra_protein_g)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(cart_id, food_id, customization_ids) DO UPDATE SET
       quantity = MIN(20, quantity + excluded.quantity)`,
  ).run(cartId, foodId, quantity, key, note, extraPrice, extraCalories, extraProtein);

  db.prepare("UPDATE carts SET updated_at = datetime('now') WHERE id = ?").run(cartId);
  res.status(201).json(buildCartResponse(userId));
});

apiRouter.patch('/cart/items/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const cartId = getOrCreateCartId(userId);
  const itemId = Number(req.params.id);
  const quantity = Number(req.body?.quantity);

  if (!Number.isFinite(quantity) || quantity <= 0) {
    db.prepare('DELETE FROM cart_items WHERE id = ? AND cart_id = ?').run(itemId, cartId);
  } else {
    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?').run(
      Math.min(20, Math.round(quantity)),
      itemId,
      cartId,
    );
  }
  res.json(buildCartResponse(userId));
});

apiRouter.delete('/cart/items/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const cartId = getOrCreateCartId(req.user!.id);
  db.prepare('DELETE FROM cart_items WHERE id = ? AND cart_id = ?').run(
    Number(req.params.id),
    cartId,
  );
  res.json(buildCartResponse(req.user!.id));
});

apiRouter.get('/coupons', (_req, res) => {
  const coupons = db
    .prepare('SELECT id, code, description, discount_type, discount_value, min_order_amount, max_discount FROM coupons WHERE is_active = 1')
    .all();
  res.json({ coupons });
});

apiRouter.post('/coupons/validate', requireAuth, (req: AuthedRequest, res: Response) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const cart = buildCartResponse(req.user!.id);
  const coupon = db
    .prepare('SELECT * FROM coupons WHERE code = ? AND is_active = 1')
    .get(code) as
    | {
        code: string;
        description: string;
        discount_type: 'percent' | 'flat';
        discount_value: number;
        min_order_amount: number;
        max_discount: number | null;
      }
    | undefined;

  if (!coupon) {
    res.status(404).json({ error: 'Invalid or inactive coupon code.' });
    return;
  }
  if (cart.subtotal < coupon.min_order_amount) {
    res.status(400).json({
      error: `Add ₹${roundMacro(coupon.min_order_amount - cart.subtotal)} more to apply ${coupon.code}.`,
    });
    return;
  }

  let discount =
    coupon.discount_type === 'percent'
      ? (cart.subtotal * coupon.discount_value) / 100
      : coupon.discount_value;
  if (coupon.max_discount !== null) discount = Math.min(discount, coupon.max_discount);
  discount = roundMacro(Math.min(discount, cart.subtotal));

  res.json({ coupon, discount_amount: discount });
});

// --- 5. ORDERS & SIMULATED PAYMENTS ---

apiRouter.post('/orders', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const deliveryAddress = String(req.body?.delivery_address || '').trim();
  const paymentMethod: 'cod' | 'online_simulated' =
    req.body?.payment_method === 'online_simulated' ? 'online_simulated' : 'cod';
  const couponCode = String(req.body?.coupon_code || '').trim().toUpperCase() || null;

  if (deliveryAddress.length < 5) {
    res.status(400).json({ error: 'Please provide a complete delivery address.' });
    return;
  }

  const cart = buildCartResponse(userId);
  if (cart.items.length === 0) {
    res.status(400).json({ error: 'Your cart is empty.' });
    return;
  }

  let discountAmount = 0;
  let appliedCoupon: string | null = null;
  if (couponCode) {
    const coupon = db
      .prepare('SELECT * FROM coupons WHERE code = ? AND is_active = 1')
      .get(couponCode) as
      | {
          code: string;
          discount_type: 'percent' | 'flat';
          discount_value: number;
          min_order_amount: number;
          max_discount: number | null;
        }
      | undefined;
    if (coupon && cart.subtotal >= coupon.min_order_amount) {
      discountAmount =
        coupon.discount_type === 'percent'
          ? (cart.subtotal * coupon.discount_value) / 100
          : coupon.discount_value;
      if (coupon.max_discount !== null) {
        discountAmount = Math.min(discountAmount, coupon.max_discount);
      }
      discountAmount = roundMacro(Math.min(discountAmount, cart.subtotal));
      appliedCoupon = coupon.code;
    }
  }

  const taxableBase = Math.max(0, cart.subtotal - discountAmount);
  const taxAmount = roundMacro(taxableBase * 0.05);
  const deliveryFee = cart.delivery_fee;
  const finalTotal = roundMacro(taxableBase + taxAmount + deliveryFee);
  const orderCode = `SB-${Date.now().toString(36).toUpperCase().slice(-5)}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;
  const txnRef =
    paymentMethod === 'online_simulated'
      ? `SIM-${crypto.randomBytes(5).toString('hex').toUpperCase()}`
      : `COD-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

  const primaryRestId = Number(cart.items[0].restaurant_id) || null;
  const today = getTodayDateString();

  db.exec('BEGIN TRANSACTION;');
  let orderId = 0;
  try {
    orderId = Number(
      db
        .prepare(
          `INSERT INTO orders (
            order_code, user_id, restaurant_id, delivery_address,
            subtotal, tax_amount, delivery_fee, discount_amount, coupon_code, total_amount,
            total_calories, total_protein_g, total_carbs_g, total_fats_g, total_fibre_g,
            order_status, payment_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)`,
        )
        .run(
          orderCode,
          userId,
          primaryRestId,
          deliveryAddress,
          cart.subtotal,
          taxAmount,
          deliveryFee,
          discountAmount,
          appliedCoupon,
          finalTotal,
          cart.nutrition.calories,
          cart.nutrition.protein_g,
          cart.nutrition.carbs_g,
          cart.nutrition.fats_g,
          cart.nutrition.fibre_g,
          paymentMethod === 'online_simulated' ? 'paid_simulated' : 'cod_due',
        ).lastInsertRowid,
    );

    const insertItem = db.prepare(
      `INSERT INTO order_items (
        order_id, food_id, restaurant_id, food_name, quantity, unit_price, customization_note,
        calories, protein_g, carbs_g, fats_g, fibre_g
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    for (const item of cart.items) {
      insertItem.run(
        orderId,
        Number(item.food_id),
        Number(item.restaurant_id),
        String(item.name),
        Number(item.quantity),
        Number(item.unit_price),
        String(item.customization_note || ''),
        Number(item.unit_calories),
        Number(item.unit_protein_g),
        Number(item.carbs_g),
        Number(item.fats_g),
        Number(item.fibre_g),
      );
    }

    db.prepare(
      `INSERT INTO payments (order_id, user_id, method, amount, status, transaction_ref)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      orderId,
      userId,
      paymentMethod,
      finalTotal,
      paymentMethod === 'online_simulated' ? 'completed_simulated' : 'cod_pending',
      txnRef,
    );

    // Nutrition tracking ledger: insert once per eligible non-cancelled order (UNIQUE user_id, order_id)
    db.prepare(
      `INSERT OR IGNORE INTO nutrition_history (
        user_id, order_id, log_date, calories, protein_g, carbs_g, fats_g, fibre_g, source_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      userId,
      orderId,
      today,
      cart.nutrition.calories,
      cart.nutrition.protein_g,
      cart.nutrition.carbs_g,
      cart.nutrition.fats_g,
      cart.nutrition.fibre_g,
      `Order ${orderCode}`,
    );

    const cartId = getOrCreateCartId(userId);
    db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cartId);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
  const payment = db.prepare('SELECT * FROM payments WHERE order_id = ?').get(orderId);
  res.status(201).json({ order, items, payment });
});

apiRouter.get('/orders', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const orders = db
    .prepare(
      `SELECT o.*, r.name AS restaurant_name, p.method AS payment_method, p.transaction_ref
       FROM orders o
       LEFT JOIN restaurants r ON r.id = o.restaurant_id
       LEFT JOIN payments p ON p.order_id = o.id
       WHERE o.user_id = ?
       ORDER BY o.created_at DESC, o.id DESC`,
    )
    .all(userId) as Array<Record<string, unknown>>;

  const itemStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  res.json({
    orders: orders.map((o) => ({
      ...o,
      items: itemStmt.all(Number(o.id)),
    })),
  });
});

apiRouter.post('/orders/:id/cancel', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const orderId = Number(req.params.id);
  const order = db
    .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
    .get(orderId, userId) as { id: number; order_status: string } | undefined;

  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.order_status === 'delivered' || order.order_status === 'cancelled') {
    res.status(400).json({ error: `Cannot cancel an order that is already ${order.order_status}.` });
    return;
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare(
      "UPDATE orders SET order_status = 'cancelled', payment_status = CASE WHEN payment_status = 'paid_simulated' THEN 'refunded' ELSE payment_status END, updated_at = datetime('now') WHERE id = ?",
    ).run(orderId);
    db.prepare(
      "UPDATE payments SET status = CASE WHEN status = 'completed_simulated' THEN 'refunded' ELSE status END WHERE order_id = ?",
    ).run(orderId);
    // Strict rule: remove cancelled order from nutrition ledger so totals remain accurate!
    db.prepare('DELETE FROM nutrition_history WHERE order_id = ? AND user_id = ?').run(orderId, userId);
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  res.json({ ok: true });
});

apiRouter.get('/payments', requireAuth, (req: AuthedRequest, res: Response) => {
  const payments = db
    .prepare(
      `SELECT p.*, o.order_code, o.order_status
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC`,
    )
    .all(req.user!.id);
  res.json({ payments });
});

// --- 6. NUTRITION TRACKING & CALCULATOR ---

apiRouter.post('/nutrition/calculate', (req, res) => {
  const b = req.body || {};
  const result = calculateNutritionTargets({
    age: Number(b.age || 24),
    heightCm: Number(b.height_cm || 170),
    weightKg: Number(b.weight_kg || 68),
    gender: b.gender ? String(b.gender) : null,
    fitnessGoal: (b.fitness_goal || 'general_fitness') as FitnessGoal,
    activityLevel: (b.activity_level || 'moderate') as ActivityLevel,
  });
  res.json(result);
});

apiRouter.get('/nutrition/summary', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const dateStr = String(req.query.date || getTodayDateString()).slice(0, 10);
  const profile = db
    .prepare('SELECT * FROM user_profiles WHERE user_id = ?')
    .get(userId) as Record<string, unknown> | undefined;

  const targetCal = Number(profile?.daily_calorie_target || 2000);
  const targetPro = Number(profile?.daily_protein_target || 80);
  const targetCarb = Number(profile?.daily_carb_target || 240);
  const targetFat = Number(profile?.daily_fat_target || 65);
  const targetFibre = Number(profile?.daily_fibre_target || 28);

  const dayRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(nh.calories), 0) AS calories,
         COALESCE(SUM(nh.protein_g), 0) AS protein_g,
         COALESCE(SUM(nh.carbs_g), 0) AS carbs_g,
         COALESCE(SUM(nh.fats_g), 0) AS fats_g,
         COALESCE(SUM(nh.fibre_g), 0) AS fibre_g,
         COUNT(nh.id) AS order_count
       FROM nutrition_history nh
       JOIN orders o ON o.id = nh.order_id
       WHERE nh.user_id = ? AND nh.log_date = ? AND o.order_status != 'cancelled'`,
    )
    .get(userId, dateStr) as Record<string, number>;

  const dayLogs = db
    .prepare(
      `SELECT nh.*, o.order_code, o.order_status, o.total_amount
       FROM nutrition_history nh
       JOIN orders o ON o.id = nh.order_id
       WHERE nh.user_id = ? AND nh.log_date = ? AND o.order_status != 'cancelled'
       ORDER BY nh.created_at DESC`,
    )
    .all(userId, dateStr);

  const history = db
    .prepare(
      `SELECT nh.log_date,
              SUM(nh.calories) AS calories,
              SUM(nh.protein_g) AS protein_g,
              SUM(nh.carbs_g) AS carbs_g,
              SUM(nh.fats_g) AS fats_g,
              SUM(nh.fibre_g) AS fibre_g,
              COUNT(nh.id) AS order_count
       FROM nutrition_history nh
       JOIN orders o ON o.id = nh.order_id
       WHERE nh.user_id = ? AND o.order_status != 'cancelled'
       GROUP BY nh.log_date
       ORDER BY nh.log_date DESC
       LIMIT 14`,
    )
    .all(userId);

  const consumedCal = Math.round(Number(dayRow.calories || 0));
  const consumedPro = roundMacro(Number(dayRow.protein_g || 0));
  const consumedCarb = roundMacro(Number(dayRow.carbs_g || 0));
  const consumedFat = roundMacro(Number(dayRow.fats_g || 0));
  const consumedFibre = roundMacro(Number(dayRow.fibre_g || 0));

  res.json({
    date: dateStr,
    targets: {
      calories: targetCal,
      protein_g: targetPro,
      carbs_g: targetCarb,
      fats_g: targetFat,
      fibre_g: targetFibre,
    },
    consumed: {
      calories: consumedCal,
      protein_g: consumedPro,
      carbs_g: consumedCarb,
      fats_g: consumedFat,
      fibre_g: consumedFibre,
      order_count: Number(dayRow.order_count || 0),
    },
    remaining: {
      calories: Math.max(0, targetCal - consumedCal),
      protein_g: roundMacro(Math.max(0, targetPro - consumedPro)),
      over_calories: Math.max(0, consumedCal - targetCal),
    },
    day_logs: dayLogs,
    history,
    disclaimer:
      'Values are based on sample dish nutrition data and eligible non-cancelled orders. Targets are informational estimates, not medical prescriptions.',
  });
});

// --- 7. RECOMMENDATIONS (RULE-BASED + GEMINI AI) ---

function getRecommendationContextForUser(userId: number | null, mealFocus?: string) {
  if (!userId) {
    return {
      fitnessGoal: 'general_fitness',
      dietaryPreference: 'Standard',
      foodPreference: 'All',
      remainingCalories: 1800,
      remainingProtein: 75,
      dailyCalorieTarget: 2000,
      dailyProteinTarget: 80,
      userAllergens: [] as string[],
      recentFoodIds: [] as number[],
      mealFocus,
    };
  }

  const profile = db
    .prepare('SELECT * FROM user_profiles WHERE user_id = ?')
    .get(userId) as Record<string, unknown> | undefined;
  const targetCal = Number(profile?.daily_calorie_target || 2000);
  const targetPro = Number(profile?.daily_protein_target || 80);
  const today = getTodayDateString();
  const consumed = db
    .prepare(
      `SELECT COALESCE(SUM(nh.calories), 0) AS cal, COALESCE(SUM(nh.protein_g), 0) AS pro
       FROM nutrition_history nh
       JOIN orders o ON o.id = nh.order_id
       WHERE nh.user_id = ? AND nh.log_date = ? AND o.order_status != 'cancelled'`,
    )
    .get(userId, today) as { cal: number; pro: number };

  const recentRows = db
    .prepare(
      `SELECT oi.food_id FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.food_id IS NOT NULL
       ORDER BY o.created_at DESC LIMIT 10`,
    )
    .all(userId) as Array<{ food_id: number }>;

  return {
    fitnessGoal: String(profile?.fitness_goal || 'general_fitness'),
    dietaryPreference: String(profile?.dietary_preference || 'Standard'),
    foodPreference: String(profile?.food_preference || 'All'),
    remainingCalories: Math.max(200, targetCal - Number(consumed.cal || 0)),
    remainingProtein: Math.max(10, roundMacro(targetPro - Number(consumed.pro || 0))),
    dailyCalorieTarget: targetCal,
    dailyProteinTarget: targetPro,
    userAllergens: getUserAllergenNames(userId),
    recentFoodIds: recentRows.map((r) => r.food_id),
    mealFocus,
  };
}

apiRouter.get('/recommendations/rule-based', (req: AuthedRequest, res: Response) => {
  const ctx = getRecommendationContextForUser(req.user?.id ?? null);
  const foods = getAllAvailableCandidateFoods();
  const recommendations = getRuleBasedRecommendations(foods, ctx, 6);
  res.json({
    engine: 'rule-based',
    engine_label: 'Rule-Based Nutrition Engine',
    context: ctx,
    recommendations,
    summary: `Filtered out ${ctx.userAllergens.length ? `your excluded allergens (${ctx.userAllergens.join(', ')})` : 'no allergens'} and ranked meals for ${ctx.fitnessGoal.replace('_', ' ')} with ~${Math.round(ctx.remainingCalories)} kcal remaining today.`,
  });
});

apiRouter.post('/recommendations/ai', async (req: AuthedRequest, res: Response) => {
  try {
    const mealFocus = String(req.body?.meal_focus || 'Balanced next meal').slice(0, 120);
    const ctx = getRecommendationContextForUser(req.user?.id ?? null, mealFocus);
    const foods = getAllAvailableCandidateFoods();
    const result = await getGeminiRecommendations(foods, ctx, 4);
    res.json({
      engine: 'ai',
      engine_label: 'Gemini AI Recommendations',
      context: ctx,
      ...result,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach Gemini AI.';
    if (msg === 'GEMINI_API_KEY_NOT_CONFIGURED') {
      res.status(503).json({
        error:
          'AI recommendations are not configured in this environment. Use the Rule-Based Nutrition Engine tab for instant allergen-safe picks.',
        code: 'AI_KEY_MISSING',
      });
      return;
    }
    res.status(502).json({
      error: `Gemini AI request failed: ${msg}. You can switch to the Rule-Based Nutrition Engine anytime.`,
    });
  }
});

// --- 8. FAVOURITES & REVIEWS ---

apiRouter.get('/favourites', requireAuth, (req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare(
      `SELECT f.*, r.name AS restaurant_name, r.is_available AS restaurant_available, c.name AS category_name
       FROM favourites fav
       JOIN food_items f ON f.id = fav.food_id
       JOIN restaurants r ON r.id = f.restaurant_id
       JOIN food_categories c ON c.id = f.category_id
       WHERE fav.user_id = ?
       ORDER BY fav.created_at DESC`,
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;
  res.json({ favourites: hydrateFoods(rows) });
});

apiRouter.post('/favourites/toggle', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const foodId = Number(req.body?.food_id);
  const existing = db
    .prepare('SELECT 1 FROM favourites WHERE user_id = ? AND food_id = ?')
    .get(userId, foodId);

  if (existing) {
    db.prepare('DELETE FROM favourites WHERE user_id = ? AND food_id = ?').run(userId, foodId);
    res.json({ favourited: false });
  } else {
    db.prepare('INSERT INTO favourites (user_id, food_id) VALUES (?, ?)').run(userId, foodId);
    res.json({ favourited: true });
  }
});

apiRouter.post('/reviews', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const restaurantId = req.body?.restaurant_id ? Number(req.body.restaurant_id) : null;
  const foodId = req.body?.food_id ? Number(req.body.food_id) : null;
  const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating || 5))));
  const comment = String(req.body?.comment || '').trim();

  if (!comment || comment.length < 3) {
    res.status(400).json({ error: 'Please write a short review comment.' });
    return;
  }
  if (!restaurantId && !foodId) {
    res.status(400).json({ error: 'Review must reference a restaurant or food item.' });
    return;
  }

  db.prepare(
    `INSERT INTO reviews (user_id, restaurant_id, food_id, rating, comment)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(userId, restaurantId, foodId, rating, comment.slice(0, 600));

  if (foodId) {
    db.prepare(
      `UPDATE food_items SET rating = ROUND((SELECT AVG(rating) FROM reviews WHERE food_id = ?), 1) WHERE id = ?`,
    ).run(foodId, foodId);
  }
  if (restaurantId) {
    db.prepare(
      `UPDATE restaurants
       SET rating = ROUND((SELECT AVG(rating) FROM reviews WHERE restaurant_id = ?), 1),
           review_count = (SELECT COUNT(*) FROM reviews WHERE restaurant_id = ?)
       WHERE id = ?`,
    ).run(restaurantId, restaurantId, restaurantId);
  }

  res.status(201).json({ ok: true });
});

// --- 9. ADMIN DASHBOARD (PROTECTED BY RBAC) ---

apiRouter.get('/admin/stats', requireAdmin, (_req, res) => {
  const counts = {
    total_users: (db.prepare("SELECT COUNT(*) as c FROM users WHERE password_hash != '!seeded-display-only!'").get() as { c: number }).c,
    regular_users: (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'regular' AND password_hash != '!seeded-display-only!'").get() as { c: number }).c,
    fitness_users: (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'fitness' AND password_hash != '!seeded-display-only!'").get() as { c: number }).c,
    total_restaurants: (db.prepare('SELECT COUNT(*) as c FROM restaurants').get() as { c: number }).c,
    total_foods: (db.prepare('SELECT COUNT(*) as c FROM food_items').get() as { c: number }).c,
    total_orders: (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c,
    total_sales: roundMacro(
      Number(
        (db.prepare("SELECT COALESCE(SUM(total_amount), 0) as s FROM orders WHERE order_status != 'cancelled'").get() as { s: number }).s,
      ),
    ),
  };

  const popularFoods = db
    .prepare(
      `SELECT oi.food_name, SUM(oi.quantity) AS total_qty, ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.order_status != 'cancelled'
       GROUP BY oi.food_name
       ORDER BY total_qty DESC
       LIMIT 6`,
    )
    .all();

  const topRestaurants = db
    .prepare(
      `SELECT r.name, COUNT(o.id) AS order_count, ROUND(COALESCE(SUM(o.total_amount), 0), 2) AS revenue
       FROM restaurants r
       LEFT JOIN orders o ON o.restaurant_id = r.id AND o.order_status != 'cancelled'
       GROUP BY r.id
       ORDER BY order_count DESC, revenue DESC
       LIMIT 6`,
    )
    .all();

  res.json({ stats: counts, popular_foods: popularFoods, top_restaurants: topRestaurants });
});

apiRouter.get('/admin/users', requireAdmin, (_req, res) => {
  const users = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.created_at,
              p.fitness_goal, p.daily_calorie_target, p.daily_protein_target
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.password_hash != '!seeded-display-only!'
       ORDER BY u.created_at DESC`,
    )
    .all();
  res.json({ users });
});

apiRouter.patch('/admin/users/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const isActive = req.body?.is_active ? 1 : 0;
  db.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ? AND role != 'admin'").run(
    isActive,
    id,
  );
  res.json({ ok: true });
});

apiRouter.get('/admin/orders', requireAdmin, (_req, res) => {
  const orders = db
    .prepare(
      `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email,
              r.name AS restaurant_name, p.method AS payment_method, p.transaction_ref
       FROM orders o
       JOIN users u ON u.id = o.user_id
       LEFT JOIN restaurants r ON r.id = o.restaurant_id
       LEFT JOIN payments p ON p.order_id = o.id
       ORDER BY o.created_at DESC, o.id DESC`,
    )
    .all();
  res.json({ orders });
});

apiRouter.patch('/admin/orders/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.order_status || '');
  const valid = ['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'];
  if (!valid.includes(status)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare("UPDATE orders SET order_status = ?, updated_at = datetime('now') WHERE id = ?").run(
      status,
      id,
    );
    if (status === 'cancelled') {
      db.prepare('DELETE FROM nutrition_history WHERE order_id = ?').run(id);
    } else if (status === 'delivered') {
      const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      if (o) {
        db.prepare(
          `INSERT OR IGNORE INTO nutrition_history (user_id, order_id, log_date, calories, protein_g, carbs_g, fats_g, fibre_g, source_note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          Number(o.user_id),
          id,
          String(o.created_at).slice(0, 10),
          Number(o.total_calories),
          Number(o.total_protein_g),
          Number(o.total_carbs_g),
          Number(o.total_fats_g),
          Number(o.total_fibre_g),
          `Order ${String(o.order_code)}`,
        );
      }
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
  res.json({ ok: true });
});

apiRouter.post('/admin/restaurants', requireAdmin, (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  if (!name) {
    res.status(400).json({ error: 'Restaurant name is required.' });
    return;
  }
  const rawImg = String(b.image_url || '').trim();
  if (rawImg && !/^(\/src\/assets\/|https?:\/\/)/i.test(rawImg)) {
    res.status(400).json({ error: 'Restaurant image URL must be an http(s) URL or local /src/assets/ path.' });
    return;
  }
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`;
  const id = Number(
    db
      .prepare(
        `INSERT INTO restaurants (name, slug, image_url, description, address, contact_phone, category, opening_hours, is_available, delivery_time_min)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        name,
        slug,
        rawImg,
        String(b.description || 'Freshly prepared meals with transparent nutrition.'),
        String(b.address || 'Bengaluru'),
        String(b.contact_phone || '+91 80 4000 0000'),
        String(b.category || 'Healthy Meals'),
        String(b.opening_hours || '8:00 AM - 10:00 PM'),
        b.is_available === false ? 0 : 1,
        Number(b.delivery_time_min || 25),
      ).lastInsertRowid,
  );
  res.status(201).json({ id });
});

apiRouter.patch('/admin/restaurants/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const row = db.prepare('SELECT * FROM restaurants WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Restaurant not found.' });
    return;
  }
  db.prepare(
    `UPDATE restaurants SET
       name = ?, description = ?, address = ?, contact_phone = ?,
       category = ?, opening_hours = ?, is_available = ?, delivery_time_min = ?
     WHERE id = ?`,
  ).run(
    String(b.name ?? row.name),
    String(b.description ?? row.description),
    String(b.address ?? row.address),
    String(b.contact_phone ?? row.contact_phone),
    String(b.category ?? row.category),
    String(b.opening_hours ?? row.opening_hours),
    b.is_available !== undefined ? (b.is_available ? 1 : 0) : Number(row.is_available),
    Number(b.delivery_time_min ?? row.delivery_time_min),
    id,
  );
  res.json({ ok: true });
});

apiRouter.delete('/admin/restaurants/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM restaurants WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

apiRouter.post('/admin/foods', requireAdmin, (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  const restaurantId = Number(b.restaurant_id);
  const categoryId = Number(b.category_id);
  if (!name || !restaurantId || !categoryId) {
    res.status(400).json({ error: 'Food name, restaurant, and category are required.' });
    return;
  }

  const rawImg = String(b.image_url || '').trim();
  if (rawImg && !/^(\/src\/assets\/|https?:\/\/)/i.test(rawImg)) {
    res.status(400).json({ error: 'Dish photo URL must be an http(s) URL or local /src/assets/ path.' });
    return;
  }

  db.exec('BEGIN TRANSACTION;');
  let id = 0;
  try {
    id = Number(
      db
        .prepare(
          `INSERT INTO food_items (
            restaurant_id, category_id, name, image_url, description, price, serving_size,
            calories, protein_g, carbs_g, fats_g, fibre_g, diet_type, prep_time_min,
            is_available, is_popular, is_sample_nutrition, secondary_tags
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        )
        .run(
          restaurantId,
          categoryId,
          name,
          rawImg,
          String(b.description || ''),
          Math.max(0, Number(b.price || 199)),
          String(b.serving_size || '300 g'),
          Math.max(0, Number(b.calories || 350)),
          Math.max(0, Number(b.protein_g || 15)),
          Math.max(0, Number(b.carbs_g || 40)),
          Math.max(0, Number(b.fats_g || 12)),
          Math.max(0, Number(b.fibre_g || 5)),
          ['veg', 'vegan', 'non_veg', 'eggetarian'].includes(String(b.diet_type))
            ? String(b.diet_type)
            : 'veg',
          Number(b.prep_time_min || 15),
          b.is_available === false ? 0 : 1,
          b.is_popular ? 1 : 0,
          String(b.secondary_tags || ''),
        ).lastInsertRowid,
    );

    if (Array.isArray(b.allergen_ids)) {
      const ins = db.prepare('INSERT OR IGNORE INTO food_allergens (food_id, allergen_id) VALUES (?, ?)');
      for (const aid of b.allergen_ids) ins.run(id, Number(aid));
    }
    if (Array.isArray(b.ingredient_ids)) {
      const ins = db.prepare('INSERT OR IGNORE INTO food_ingredients (food_id, ingredient_id, quantity_note) VALUES (?, ?, ?)');
      for (const iid of b.ingredient_ids) ins.run(id, Number(iid), 'Standard portion');
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  res.status(201).json({ id });
});

apiRouter.patch('/admin/foods/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const row = db.prepare('SELECT * FROM food_items WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Food item not found.' });
    return;
  }
  db.prepare(
    `UPDATE food_items SET
       name = ?, description = ?, price = ?, calories = ?, protein_g = ?,
       carbs_g = ?, fats_g = ?, fibre_g = ?, is_available = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    String(b.name ?? row.name),
    String(b.description ?? row.description),
    Math.max(0, Number(b.price ?? row.price)),
    Math.max(0, Number(b.calories ?? row.calories)),
    Math.max(0, Number(b.protein_g ?? row.protein_g)),
    Math.max(0, Number(b.carbs_g ?? row.carbs_g)),
    Math.max(0, Number(b.fats_g ?? row.fats_g)),
    Math.max(0, Number(b.fibre_g ?? row.fibre_g)),
    b.is_available !== undefined ? (b.is_available ? 1 : 0) : Number(row.is_available),
    id,
  );
  res.json({ ok: true });
});

apiRouter.delete('/admin/foods/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM food_items WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

apiRouter.post('/admin/categories', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const description = String(req.body?.description || '').trim();
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const id = Number(
    db
      .prepare('INSERT INTO food_categories (name, slug, description, sort_order) VALUES (?, ?, ?, 99)')
      .run(name, slug, description).lastInsertRowid,
  );
  res.status(201).json({ id });
});

apiRouter.delete('/admin/categories/:id', requireAdmin, (req, res) => {
  try {
    db.prepare('DELETE FROM food_categories WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Cannot delete a category that still has food items assigned.' });
  }
});
