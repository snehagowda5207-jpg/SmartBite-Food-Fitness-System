import { useCallback, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from './api.ts';
import type {
  Address,
  Allergen,
  AppPage,
  CartState,
  FoodCategory,
  FoodItem,
  OrderItem,
  OrderRecord,
  Restaurant,
  User,
  UserProfile,
} from './types.ts';
import { Header } from './components/Header.tsx';
import { AllergyWarningModal } from './components/AllergyWarningModal.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { RestaurantsPage } from './pages/RestaurantsPage.tsx';
import { MenuPage } from './pages/MenuPage.tsx';
import {
  CartPage,
  CheckoutPage,
  OrderConfirmationPage,
  OrdersHistoryPage,
} from './pages/CartCheckoutPages.tsx';
import { AdminLoginPage, LoginPage, RegisterPage } from './pages/AuthPages.tsx';
import {
  FavouritesPage,
  NutritionPage,
  ProfilePage,
  UserDashboardPage,
} from './pages/DashboardPages.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';

const EMPTY_CART: CartState = {
  items: [],
  item_count: 0,
  subtotal: 0,
  tax_amount: 0,
  delivery_fee: 0,
  estimated_total: 0,
  nutrition: { calories: 0, protein_g: 0, carbs_g: 0, fats_g: 0, fibre_g: 0 },
};

export default function App() {
  const [page, setPage] = useState<AppPage>('home');
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<number | null>(null);
  const [selectedFoodId, setSelectedFoodId] = useState<number | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [allergies, setAllergies] = useState<Allergen[]>([]);

  const [allAllergens, setAllAllergens] = useState<Allergen[]>([]);
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [popularFoods, setPopularFoods] = useState<FoodItem[]>([]);
  const [favouriteIds, setFavouriteIds] = useState<Set<number>>(new Set());

  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(
    null,
  );
  const [lastOrder, setLastOrder] = useState<{
    order: OrderRecord;
    items: OrderItem[];
    payment: { method: string; status: string; transaction_ref: string; amount: number };
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [allergyPrompt, setAllergyPrompt] = useState<{
    food: FoodItem;
    conflicts: string[];
    quantity: number;
    customizationIds: number[];
  } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const navigate = useCallback((next: AppPage) => {
    setPage(next);
    if (next !== 'restaurant-detail') setSelectedRestaurantId(null);
    if (next !== 'food-detail') setSelectedFoodId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshCatalog = useCallback(async () => {
    const [algRes, catRes, restRes, foodRes] = await Promise.all([
      apiRequest<{ allergens: Allergen[] }>('/api/allergens'),
      apiRequest<{ categories: FoodCategory[] }>('/api/categories'),
      apiRequest<{ restaurants: Restaurant[] }>('/api/restaurants'),
      apiRequest<{ foods: FoodItem[] }>('/api/foods?popular=1'),
    ]);
    setAllAllergens(algRes.allergens);
    setCategories(catRes.categories);
    setRestaurants(restRes.restaurants);
    setPopularFoods(foodRes.foods);
  }, []);

  const refreshUserState = useCallback(async () => {
    const me = await apiRequest<{
      authenticated: boolean;
      user: User | null;
      profile: UserProfile | null;
      addresses: Address[];
      allergies: Allergen[];
    }>('/api/auth/me');
    setUser(me.user);
    setProfile(me.profile);
    setAddresses(me.addresses || []);
    setAllergies(me.allergies || []);

    if (me.authenticated && me.user) {
      const [cartRes, favRes] = await Promise.all([
        apiRequest<CartState>('/api/cart'),
        apiRequest<{ favourites: FoodItem[] }>('/api/favourites'),
      ]);
      setCart(cartRes);
      setFavouriteIds(new Set(favRes.favourites.map((f) => f.id)));
    } else {
      setCart(EMPTY_CART);
      setFavouriteIds(new Set());
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
    refreshUserState();
  }, [refreshCatalog, refreshUserState]);

  const userAllergenNames = allergies.map((a) => a.name);

  const commitAddToCart = async (
    food: FoodItem,
    quantity = 1,
    customizationIds: number[] = [],
  ) => {
    try {
      const nextCart = await apiRequest<CartState>('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({
          food_id: food.id,
          quantity,
          customization_ids: customizationIds,
        }),
      });
      setCart(nextCart);
      showToast(`Added ${quantity}× ${food.name} to cart`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add item.');
    }
  };

  const handleAddFood = (
    food: FoodItem,
    quantity = 1,
    customizationIds: number[] = [],
  ) => {
    if (!user) {
      showToast('Please sign in to add items to your cart.');
      navigate('login');
      return;
    }
    const conflicts = food.allergens
      .map((a) => a.name)
      .filter((name) =>
        userAllergenNames.some((u) => u.toLowerCase() === name.toLowerCase()),
      );
    if (conflicts.length > 0) {
      setAllergyPrompt({ food, conflicts, quantity, customizationIds });
      return;
    }
    commitAddToCart(food, quantity, customizationIds);
  };

  const handleToggleFavourite = async (foodId: number) => {
    if (!user) {
      showToast('Sign in to save favourite dishes.');
      navigate('login');
      return;
    }
    const res = await apiRequest<{ favourited: boolean }>('/api/favourites/toggle', {
      method: 'POST',
      body: JSON.stringify({ food_id: foodId }),
    });
    setFavouriteIds((prev) => {
      const next = new Set(prev);
      if (res.favourited) next.add(foodId);
      else next.delete(foodId);
      return next;
    });
    showToast(res.favourited ? 'Saved to favourites' : 'Removed from favourites');
  };

  const handleUpdateCartQty = async (itemId: number, qty: number) => {
    const next = await apiRequest<CartState>(`/api/cart/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity: qty }),
    });
    setCart(next);
  };

  const handleRemoveCartItem = async (itemId: number) => {
    const next = await apiRequest<CartState>(`/api/cart/items/${itemId}`, {
      method: 'DELETE',
    });
    setCart(next);
  };

  const handleLogout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setAddresses([]);
    setAllergies([]);
    setCart(EMPTY_CART);
    setAppliedCoupon(null);
    setFavouriteIds(new Set());
    navigate('home');
  };

  const openFood = (id: number) => {
    setSelectedFoodId(id);
    setPage('food-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openRestaurant = (id: number) => {
    setSelectedRestaurantId(id);
    setPage('restaurant-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-[#14221B]">
      <Header
        currentPage={page}
        user={user}
        cartCount={cart.item_count}
        onNavigate={navigate}
      />

      <main className="flex-1">
        {page === 'home' && (
          <HomePage
            user={user}
            popularFoods={popularFoods}
            restaurants={restaurants}
            favouriteIds={favouriteIds}
            userAllergenNames={userAllergenNames}
            onNavigate={navigate}
            onOpenFood={openFood}
            onOpenRestaurant={openRestaurant}
            onAddFood={handleAddFood}
            onToggleFavourite={handleToggleFavourite}
          />
        )}

        {page === 'about' && <AboutPage onNavigate={navigate} />}

        {(page === 'restaurants' || page === 'restaurant-detail') && (
          <RestaurantsPage
            selectedRestaurantId={selectedRestaurantId}
            user={user}
            favouriteIds={favouriteIds}
            userAllergenNames={userAllergenNames}
            onSelectRestaurant={(id) => {
              setSelectedRestaurantId(id);
              setPage(id ? 'restaurant-detail' : 'restaurants');
            }}
            onOpenFood={openFood}
            onAddFood={handleAddFood}
            onToggleFavourite={handleToggleFavourite}
            onRequireLogin={() => navigate('login')}
          />
        )}

        {(page === 'menu' || page === 'food-detail') && (
          <MenuPage
            selectedFoodId={selectedFoodId}
            categories={categories}
            user={user}
            favouriteIds={favouriteIds}
            userAllergenNames={userAllergenNames}
            onSelectFood={(id) => {
              setSelectedFoodId(id);
              setPage(id ? 'food-detail' : 'menu');
            }}
            onAddFood={handleAddFood}
            onToggleFavourite={handleToggleFavourite}
            onRequireLogin={() => navigate('login')}
          />
        )}

        {page === 'cart' && (
          <CartPage
            user={user}
            cart={cart}
            onUpdateQty={handleUpdateCartQty}
            onRemoveItem={handleRemoveCartItem}
            onNavigate={navigate}
            appliedCoupon={appliedCoupon}
            onApplyCoupon={(code, discount) => setAppliedCoupon({ code, discount })}
            onClearCoupon={() => setAppliedCoupon(null)}
          />
        )}

        {page === 'checkout' && (
          <CheckoutPage
            cart={cart}
            addresses={addresses}
            appliedCoupon={appliedCoupon}
            onNavigate={navigate}
            onOrderPlaced={async (payload) => {
              setLastOrder(payload);
              setAppliedCoupon(null);
              await refreshUserState();
              navigate('order-confirmation');
            }}
          />
        )}

        {page === 'order-confirmation' && lastOrder && (
          <OrderConfirmationPage confirmation={lastOrder} onNavigate={navigate} />
        )}

        {page === 'orders' && (
          <OrdersHistoryPage
            user={user}
            onNavigate={navigate}
            onOrdersChanged={refreshUserState}
          />
        )}

        {page === 'dashboard' && (
          <UserDashboardPage
            user={user}
            profile={profile}
            allergies={allergies}
            allAllergens={allAllergens}
            addresses={addresses}
            favouriteIds={favouriteIds}
            userAllergenNames={userAllergenNames}
            onNavigate={navigate}
            onOpenFood={openFood}
            onAddFood={handleAddFood}
            onToggleFavourite={handleToggleFavourite}
            onRefreshUser={refreshUserState}
            onLogout={handleLogout}
          />
        )}

        {page === 'nutrition' && (
          <NutritionPage user={user} profile={profile} onNavigate={navigate} />
        )}

        {page === 'favourites' && (
          <FavouritesPage
            user={user}
            favouriteIds={favouriteIds}
            userAllergenNames={userAllergenNames}
            onNavigate={navigate}
            onOpenFood={openFood}
            onAddFood={handleAddFood}
            onToggleFavourite={handleToggleFavourite}
          />
        )}

        {page === 'profile' && user && (
          <ProfilePage
            user={user}
            profile={profile}
            allergies={allergies}
            allAllergens={allAllergens}
            addresses={addresses}
            onRefreshUser={refreshUserState}
            onLogout={handleLogout}
          />
        )}

        {page === 'login' && (
          <LoginPage onAuthenticated={refreshUserState} onNavigate={navigate} />
        )}

        {page === 'register' && (
          <RegisterPage
            allergens={allAllergens}
            onAuthenticated={refreshUserState}
            onNavigate={navigate}
          />
        )}

        {page === 'admin-login' && (
          <AdminLoginPage onAuthenticated={refreshUserState} onNavigate={navigate} />
        )}

        {page === 'admin-dashboard' && (
          <AdminDashboardPage
            user={user}
            categories={categories}
            onRefreshCatalog={refreshCatalog}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E6E3D8] bg-[#F4F2EB] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#53625A]">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-sm text-[#14221B]">SmartBite</span>
            <span>Online food ordering & daily nutrition management</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button onClick={() => navigate('about')} className="hover:text-[#14221B] cursor-pointer">About</button>
            <button onClick={() => navigate('restaurants')} className="hover:text-[#14221B] cursor-pointer">Restaurants</button>
            <button onClick={() => navigate('menu')} className="hover:text-[#14221B] cursor-pointer">Menu</button>
            <button onClick={() => navigate('nutrition')} className="hover:text-[#14221B] cursor-pointer">Calculator</button>
            <button onClick={() => navigate('admin-login')} className="hover:text-[#14221B] cursor-pointer">Admin</button>
          </div>
        </div>
      </footer>

      {/* Blocking Allergy Safety Modal */}
      {allergyPrompt && (
        <AllergyWarningModal
          food={allergyPrompt.food}
          conflicts={allergyPrompt.conflicts}
          onCancel={() => setAllergyPrompt(null)}
          onConfirm={() => {
            const p = allergyPrompt;
            setAllergyPrompt(null);
            commitAddToCart(p.food, p.quantity, p.customizationIds);
          }}
        />
      )}

      {/* Subtle Action Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#14221B] text-white text-sm px-4 py-2.5 rounded-lg shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
