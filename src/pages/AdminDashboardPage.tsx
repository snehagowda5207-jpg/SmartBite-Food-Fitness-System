import { useEffect, useState } from 'react';
import { LogOut, Plus, Trash2 } from 'lucide-react';
import { apiRequest, formatCurrency, formatOrderStatus } from '../api.ts';
import type {
  FoodCategory,
  FoodItem,
  OrderRecord,
  Restaurant,
  User,
} from '../types.ts';

interface AdminDashboardProps {
  user: User | null;
  categories: FoodCategory[];
  onRefreshCatalog: () => Promise<void>;
  onLogout: () => Promise<void>;
}

type AdminTab = 'overview' | 'restaurants' | 'foods' | 'orders' | 'users' | 'categories';

export function AdminDashboardPage({
  user,
  categories,
  onRefreshCatalog,
  onLogout,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<Record<string, number>>({});
  const [popularFoods, setPopularFoods] = useState<Array<{ food_name: string; total_qty: number; revenue: number }>>([]);
  const [topRests, setTopRests] = useState<Array<{ name: string; order_count: number; revenue: number }>>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [users, setUsers] = useState<Array<User & { fitness_goal?: string; daily_calorie_target?: number }>>([]);

  // Quick Add Forms
  const [newRestName, setNewRestName] = useState('');
  const [newRestCat, setNewRestCat] = useState('Healthy Meals');
  const [newRestAddr, setNewRestAddr] = useState('Indiranagar, Bengaluru');
  const [newRestImg, setNewRestImg] = useState('');

  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodRestId, setNewFoodRestId] = useState('');
  const [newFoodCatId, setNewFoodCatId] = useState('');
  const [newFoodPrice, setNewFoodPrice] = useState('229');
  const [newFoodCal, setNewFoodCal] = useState('380');
  const [newFoodPro, setNewFoodPro] = useState('24');
  const [newFoodDiet, setNewFoodDiet] = useState('veg');
  const [newFoodImg, setNewFoodImg] = useState('');

  const [newCatName, setNewCatName] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = async () => {
    const [st, r, f, o, u] = await Promise.all([
      apiRequest<{
        stats: Record<string, number>;
        popular_foods: Array<{ food_name: string; total_qty: number; revenue: number }>;
        top_restaurants: Array<{ name: string; order_count: number; revenue: number }>;
      }>('/api/admin/stats'),
      apiRequest<{ restaurants: Restaurant[] }>('/api/restaurants'),
      apiRequest<{ foods: FoodItem[] }>('/api/foods'),
      apiRequest<{ orders: OrderRecord[] }>('/api/admin/orders'),
      apiRequest<{ users: Array<User & { fitness_goal?: string; daily_calorie_target?: number }> }>('/api/admin/users'),
    ]);
    setStats(st.stats);
    setPopularFoods(st.popular_foods);
    setTopRests(st.top_restaurants);
    setRestaurants(r.restaurants);
    setFoods(f.foods);
    setOrders(o.orders);
    setUsers(u.users);
    if (!newFoodRestId && r.restaurants[0]) setNewFoodRestId(String(r.restaurants[0].id));
    if (!newFoodCatId && categories[0]) setNewFoodCatId(String(categories[0].id));
  };

  useEffect(() => {
    if (user?.role === 'admin') loadAll();
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <p className="font-display text-xl font-bold text-[#14221B]">Administrator access required</p>
      </div>
    );
  }

  const addRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/restaurants', {
        method: 'POST',
        body: JSON.stringify({
          name: newRestName,
          category: newRestCat,
          address: newRestAddr,
          image_url: newRestImg.trim(),
        }),
      });
      setNewRestName('');
      setNewRestImg('');
      setNotice('Restaurant added.');
      await loadAll();
      await onRefreshCatalog();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to add restaurant.');
    }
  };

  const toggleRestAvail = async (r: Restaurant) => {
    await apiRequest(`/api/admin/restaurants/${r.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_available: r.is_available !== 1 }),
    });
    await loadAll();
    await onRefreshCatalog();
  };

  const deleteRest = async (id: number) => {
    await apiRequest(`/api/admin/restaurants/${id}`, { method: 'DELETE' });
    await loadAll();
    await onRefreshCatalog();
  };

  const addFood = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/foods', {
        method: 'POST',
        body: JSON.stringify({
          name: newFoodName,
          restaurant_id: Number(newFoodRestId),
          category_id: Number(newFoodCatId),
          price: Number(newFoodPrice),
          calories: Number(newFoodCal),
          protein_g: Number(newFoodPro),
          carbs_g: 38,
          fats_g: 11,
          fibre_g: 6,
          diet_type: newFoodDiet,
          image_url: newFoodImg.trim(),
        }),
      });
      setNewFoodName('');
      setNewFoodImg('');
      setNotice('Food item added to menu.');
      await loadAll();
      await onRefreshCatalog();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to add food item.');
    }
  };

  const toggleFoodAvail = async (f: FoodItem) => {
    await apiRequest(`/api/admin/foods/${f.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_available: f.is_available !== 1 }),
    });
    await loadAll();
    await onRefreshCatalog();
  };

  const deleteFood = async (id: number) => {
    await apiRequest(`/api/admin/foods/${id}`, { method: 'DELETE' });
    await loadAll();
    await onRefreshCatalog();
  };

  const updateOrderStatus = async (id: number, order_status: string) => {
    await apiRequest(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ order_status }),
    });
    setNotice(`Order #${id} updated to ${formatOrderStatus(order_status)}.`);
    await loadAll();
  };

  const toggleUserActive = async (u: User) => {
    await apiRequest(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: u.is_active !== 1 }),
    });
    await loadAll();
  };

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: newCatName }),
    });
    setNewCatName('');
    await onRefreshCatalog();
    await loadAll();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E3D8] pb-5">
        <div>
          <p className="text-xs font-semibold text-[#1D6F42]">Admin Console</p>
          <h1 className="font-display text-3xl font-bold text-[#14221B]">SmartBite Operations</h1>
        </div>
        <button
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#B91C1C] bg-white border border-[#DFDCD0] rounded-lg hover:bg-[#FEF2F2] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign out
        </button>
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-[#F2F0E8] rounded-xl w-fit">
        {(['overview', 'orders', 'foods', 'restaurants', 'users', 'categories'] as AdminTab[]).map(
          (t) => (
            <button
              key={t}
              onClick={() => {
                setTab(t);
                setNotice('');
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg capitalize cursor-pointer whitespace-nowrap shrink-0 ${
                tab === t ? 'bg-white text-[#14221B] shadow-sm' : 'text-[#53625A] hover:text-[#14221B]'
              }`}
            >
              {t}
            </button>
          ),
        )}
      </div>

      {notice && (
        <p className="text-xs text-[#1D6F42] bg-[#EDF6F0] border border-[#CFE4D6] rounded-lg px-4 py-2">
          {notice}
        </p>
      )}

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total users', value: stats.total_users ?? 0 },
              { label: 'Regular / Fitness', value: `${stats.regular_users ?? 0} / ${stats.fitness_users ?? 0}` },
              { label: 'Restaurants / Dishes', value: `${stats.total_restaurants ?? 0} / ${stats.total_foods ?? 0}` },
              { label: 'Total sales', value: formatCurrency(stats.total_sales ?? 0) },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-[#E6E3D8] rounded-xl p-5">
                <div className="text-xs text-[#53625A]">{k.label}</div>
                <div className="font-mono text-2xl font-bold tabular-nums text-[#14221B] mt-1">
                  {k.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E6E3D8] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#14221B]">Popular ordered dishes</h2>
              {popularFoods.length === 0 ? (
                <p className="text-sm text-[#53625A]">No orders recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#F0EDE3] text-sm">
                  {popularFoods.map((p) => (
                    <div key={p.food_name} className="py-2 flex justify-between">
                      <span>{p.food_name}</span>
                      <span className="font-mono tabular-nums text-[#53625A]">
                        {p.total_qty} sold · {formatCurrency(p.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E6E3D8] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#14221B]">Top restaurants</h2>
              <div className="divide-y divide-[#F0EDE3] text-sm">
                {topRests.map((r) => (
                  <div key={r.name} className="py-2 flex justify-between">
                    <span>{r.name}</span>
                    <span className="font-mono tabular-nums text-[#53625A]">
                      {r.order_count} orders · {formatCurrency(r.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white border border-[#E6E3D8] rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF9F5] border-b border-[#E6E3D8] text-xs text-[#53625A]">
              <tr>
                <th className="text-left p-3">Order</th>
                <th className="text-left p-3">Customer</th>
                <th className="text-right p-3">Total</th>
                <th className="text-left p-3">Payment</th>
                <th className="text-left p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE3]">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="p-3 font-mono font-semibold">{o.order_code}</td>
                  <td className="p-3">{o.customer_name}</td>
                  <td className="p-3 text-right font-mono tabular-nums">{formatCurrency(o.total_amount)}</td>
                  <td className="p-3 text-xs text-[#53625A]">{o.payment_status}</td>
                  <td className="p-3">
                    <select
                      value={o.order_status}
                      onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                      className="px-2.5 py-1 text-xs bg-[#FAF9F5] border border-[#DFDCD0] rounded-md"
                    >
                      {['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'].map((st) => (
                        <option key={st} value={st}>
                          {formatOrderStatus(st)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-[#53625A]">
                    No customer orders placed yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'restaurants' && (
        <div className="space-y-5">
          <form onSubmit={addRestaurant} className="bg-white border border-[#E6E3D8] rounded-xl p-5 grid sm:grid-cols-4 gap-3 items-end">
            <div className="space-y-1">
              <label className="text-xs font-semibold">Restaurant name</label>
              <input required value={newRestName} onChange={(e) => setNewRestName(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Category</label>
              <input required value={newRestCat} onChange={(e) => setNewRestCat(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Address</label>
              <input required value={newRestAddr} onChange={(e) => setNewRestAddr(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
            </div>
            <div className="flex gap-2 items-end">
              <div className="flex-1 space-y-1">
                <label className="text-xs font-semibold">Photo URL</label>
                <input type="text" placeholder="https://..." value={newRestImg} onChange={(e) => setNewRestImg(e.target.value)} className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
              </div>
              <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1D6F42] rounded-lg cursor-pointer shrink-0">
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
          </form>

          <div className="bg-white border border-[#E6E3D8] rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF9F5] border-b border-[#E6E3D8] text-xs text-[#53625A]">
                <tr>
                  <th className="text-left p-3">Restaurant</th>
                  <th className="text-left p-3">Category</th>
                  <th className="text-left p-3">Status</th>
                  <th className="text-right p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE3]">
                {restaurants.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 font-medium">{r.name}</td>
                    <td className="p-3 text-[#53625A]">{r.category}</td>
                    <td className="p-3">
                      <button
                        onClick={() => toggleRestAvail(r)}
                        className={`text-xs font-semibold underline cursor-pointer ${r.is_available === 1 ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}
                      >
                        {r.is_available === 1 ? 'Open' : 'Unavailable'}
                      </button>
                    </td>
                    <td className="p-3 text-right">
                      <button onClick={() => deleteRest(r.id)} className="text-[#B91C1C] hover:opacity-70 cursor-pointer" aria-label="Delete restaurant">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'foods' && (
        <div className="space-y-5">
          <form onSubmit={addFood} className="bg-white border border-[#E6E3D8] rounded-xl p-5 grid sm:grid-cols-4 gap-3 items-end">
            <input required placeholder="Food item name" value={newFoodName} onChange={(e) => setNewFoodName(e.target.value)} className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg sm:col-span-2" />
            <select value={newFoodRestId} onChange={(e) => setNewFoodRestId(e.target.value)} className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg">
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <select value={newFoodCatId} onChange={(e) => setNewFoodCatId(e.target.value)} className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg">
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input type="number" placeholder="Price ₹" value={newFoodPrice} onChange={(e) => setNewFoodPrice(e.target.value)} className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
            <input type="number" placeholder="Calories" value={newFoodCal} onChange={(e) => setNewFoodCal(e.target.value)} className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
            <input type="number" placeholder="Protein (g)" value={newFoodPro} onChange={(e) => setNewFoodPro(e.target.value)} className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg" />
            <input type="text" placeholder="Unique photo URL (https://... or /src/assets/images/...)" value={newFoodImg} onChange={(e) => setNewFoodImg(e.target.value)} className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg sm:col-span-3" />
            <div className="flex gap-2">
              <select value={newFoodDiet} onChange={(e) => setNewFoodDiet(e.target.value)} className="flex-1 px-2 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg">
                <option value="veg">Veg</option>
                <option value="vegan">Vegan</option>
                <option value="non_veg">Non-Veg</option>
              </select>
              <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#1D6F42] rounded-lg cursor-pointer">
                Add
              </button>
            </div>
          </form>

          <div className="bg-white border border-[#E6E3D8] rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF9F5] border-b border-[#E6E3D8] text-xs text-[#53625A]">
                <tr>
                  <th className="text-left p-3">Dish</th>
                  <th className="text-left p-3">Restaurant</th>
                  <th className="text-right p-3">Price</th>
                  <th className="text-right p-3">Calories / Protein</th>
                  <th className="text-left p-3">Available</th>
                  <th className="text-right p-3">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE3]">
                {foods.map((f) => (
                  <tr key={f.id}>
                    <td className="p-3 font-medium">{f.name}</td>
                    <td className="p-3 text-[#53625A]">{f.restaurant_name}</td>
                    <td className="p-3 text-right font-mono tabular-nums">{formatCurrency(f.price)}</td>
                    <td className="p-3 text-right font-mono tabular-nums text-xs text-[#53625A]">
                      {f.calories} kcal · {f.protein_g}g
                    </td>
                    <td className="p-3">
                      <button
                        onClick={() => toggleFoodAvail(f)}
                        className={`text-xs font-semibold underline cursor-pointer ${f.is_available === 1 ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}
                      >
                        {f.is_available === 1 ? 'In stock' : 'Hidden'}
                      </button>
                    </td>
                    <td className="p-3 text-right">
                      <button onClick={() => deleteFood(f.id)} className="text-[#B91C1C] hover:opacity-70 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white border border-[#E6E3D8] rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF9F5] border-b border-[#E6E3D8] text-xs text-[#53625A]">
              <tr>
                <th className="text-left p-3">Name</th>
                <th className="text-left p-3">Email</th>
                <th className="text-left p-3">Role</th>
                <th className="text-right p-3">Calorie target</th>
                <th className="text-left p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE3]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3 font-medium">{u.full_name}</td>
                  <td className="p-3 text-[#53625A]">{u.email}</td>
                  <td className="p-3 capitalize">{u.role}</td>
                  <td className="p-3 text-right font-mono tabular-nums">{u.daily_calorie_target ?? '—'}</td>
                  <td className="p-3">
                    {u.role === 'admin' ? (
                      <span className="text-xs text-[#53625A]">Admin</span>
                    ) : (
                      <button
                        onClick={() => toggleUserActive(u)}
                        className={`text-xs font-semibold underline cursor-pointer ${u.is_active === 1 ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}
                      >
                        {u.is_active === 1 ? 'Active' : 'Suspended'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'categories' && (
        <div className="space-y-4">
          <form onSubmit={addCategory} className="flex gap-3 max-w-md">
            <input required value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="New category name" className="flex-1 px-3 py-2 text-sm bg-white border border-[#DFDCD0] rounded-lg" />
            <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-[#1D6F42] rounded-lg cursor-pointer">
              Add
            </button>
          </form>
          <div className="grid sm:grid-cols-3 gap-3">
            {categories.map((c) => (
              <div key={c.id} className="bg-white border border-[#E6E3D8] rounded-xl p-4 flex justify-between text-sm">
                <span className="font-medium text-[#14221B]">{c.name}</span>
                <span className="font-mono text-xs text-[#53625A]">{c.item_count ?? 0} dishes</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
