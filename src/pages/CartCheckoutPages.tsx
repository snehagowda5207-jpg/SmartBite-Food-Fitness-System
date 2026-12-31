import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { apiRequest, formatCurrency, formatOrderStatus } from '../api.ts';
import type {
  Address,
  AppPage,
  CartState,
  Coupon,
  OrderItem,
  OrderRecord,
  User,
} from '../types.ts';
import { DishVisual } from '../components/DishVisual.tsx';

interface CartPageProps {
  user: User | null;
  cart: CartState;
  onUpdateQty: (itemId: number, qty: number) => void;
  onRemoveItem: (itemId: number) => void;
  onNavigate: (page: AppPage) => void;
  onApplyCoupon: (code: string, discount: number) => void;
  appliedCoupon: { code: string; discount: number } | null;
  onClearCoupon: () => void;
}

export function CartPage({
  user,
  cart,
  onUpdateQty,
  onRemoveItem,
  onNavigate,
  onApplyCoupon,
  appliedCoupon,
  onClearCoupon,
}: CartPageProps) {
  const [couponCode, setCouponCode] = useState(appliedCoupon?.code || '');
  const [couponMsg, setCouponMsg] = useState('');
  const [availableCoupons, setAvailableCoupons] = useState<Coupon[]>([]);

  useEffect(() => {
    apiRequest<{ coupons: Coupon[] }>('/api/coupons').then((d) =>
      setAvailableCoupons(d.coupons),
    );
  }, []);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#14221B]">Your cart</h1>
        <p className="text-sm text-[#53625A]">Sign in to save items, check allergy alerts, and place orders.</p>
        <button
          onClick={() => onNavigate('login')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer"
        >
          Sign in
        </button>
      </div>
    );
  }

  const handleValidateCoupon = async (code: string) => {
    setCouponMsg('');
    try {
      const res = await apiRequest<{ coupon: Coupon; discount_amount: number }>(
        '/api/coupons/validate',
        { method: 'POST', body: JSON.stringify({ code }) },
      );
      onApplyCoupon(res.coupon.code, res.discount_amount);
      setCouponCode(res.coupon.code);
      setCouponMsg(`Applied ${res.coupon.code} (−${formatCurrency(res.discount_amount)})`);
    } catch (err) {
      setCouponMsg(err instanceof Error ? err.message : 'Unable to apply coupon.');
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#14221B]">Your cart is empty</h1>
        <p className="text-sm text-[#53625A]">
          Explore the menu to add balanced meals and track your nutrition automatically.
        </p>
        <button
          onClick={() => onNavigate('menu')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer"
        >
          Browse menu
        </button>
      </div>
    );
  }

  const discount = appliedCoupon ? Math.min(appliedCoupon.discount, cart.subtotal) : 0;
  const taxable = Math.max(0, cart.subtotal - discount);
  const tax = Math.round(taxable * 0.05 * 10) / 10;
  const finalTotal = Math.round((taxable + tax + cart.delivery_fee) * 10) / 10;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <h1 className="font-display text-3xl font-bold text-[#14221B]">Your cart</h1>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          {cart.items.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#E6E3D8] rounded-xl p-4 flex flex-col sm:flex-row gap-4"
            >
              <div className="w-full sm:w-28 h-24 rounded-lg overflow-hidden bg-[#F2F0E8] shrink-0">
                <DishVisual src={item.image_url} alt={item.name} />
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#14221B]">
                      {item.name}
                    </h2>
                    <p className="text-xs text-[#53625A]">
                      {item.restaurant_name} · {item.serving_size}
                    </p>
                  </div>
                  <button
                    onClick={() => onRemoveItem(item.id)}
                    aria-label="Remove item"
                    className="p-1.5 text-[#53625A] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {item.customization_note && (
                  <p className="text-xs text-[#1D6F42]">Add-ons: {item.customization_note}</p>
                )}
                <p className="font-mono text-xs tabular-nums text-[#53625A]">
                  {item.unit_calories * item.quantity} kcal ·{' '}
                  {Math.round(item.unit_protein_g * item.quantity * 10) / 10}g protein
                </p>
                {item.allergen_conflicts.length > 0 && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Allergen conflict: {item.allergen_conflicts.join(', ')}
                  </div>
                )}
                <div className="pt-2 flex items-center justify-between">
                  <div className="inline-flex items-center border border-[#DFDCD0] rounded-lg bg-[#FAF9F5]">
                    <button
                      onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                      className="px-3 py-1 text-sm font-semibold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="px-3 font-mono text-sm tabular-nums">{item.quantity}</span>
                    <button
                      onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                      className="px-3 py-1 text-sm font-semibold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <span className="font-mono text-base font-semibold tabular-nums text-[#14221B]">
                    {formatCurrency(item.line_total)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary panel */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#E6E3D8] rounded-xl p-5 space-y-3">
            <h3 className="font-display text-lg font-semibold text-[#14221B]">
              Nutrition preview
            </h3>
            <p className="text-xs text-[#53625A]">
              Will be automatically logged to your nutrition history upon order placement.
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
              <div className="bg-[#FAF9F5] p-2.5 rounded-lg border border-[#ECE9DF]">
                <div className="text-[#53625A]">Calories</div>
                <div className="text-base font-semibold text-[#14221B]">{cart.nutrition.calories} kcal</div>
              </div>
              <div className="bg-[#FAF9F5] p-2.5 rounded-lg border border-[#ECE9DF]">
                <div className="text-[#53625A]">Protein</div>
                <div className="text-base font-semibold text-[#14221B]">{cart.nutrition.protein_g} g</div>
              </div>
              <div className="bg-[#FAF9F5] p-2.5 rounded-lg border border-[#ECE9DF]">
                <div className="text-[#53625A]">Carbs</div>
                <div className="text-sm font-semibold text-[#14221B]">{cart.nutrition.carbs_g} g</div>
              </div>
              <div className="bg-[#FAF9F5] p-2.5 rounded-lg border border-[#ECE9DF]">
                <div className="text-[#53625A]">Fats / Fibre</div>
                <div className="text-sm font-semibold text-[#14221B]">
                  {cart.nutrition.fats_g}g / {cart.nutrition.fibre_g}g
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6E3D8] rounded-xl p-5 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#14221B]">Order summary</h3>
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Coupon code"
                  className="flex-1 px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
                />
                <button
                  onClick={() => handleValidateCoupon(couponCode)}
                  className="px-3.5 py-2 text-xs font-semibold text-[#14221B] bg-[#F2F0E8] hover:bg-[#E6E3D8] rounded-lg cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {couponMsg && <p className="text-xs text-[#1D6F42]">{couponMsg}</p>}
              {appliedCoupon && (
                <button
                  onClick={() => {
                    onClearCoupon();
                    setCouponCode('');
                    setCouponMsg('');
                  }}
                  className="text-xs text-[#B91C1C] underline cursor-pointer"
                >
                  Remove {appliedCoupon.code}
                </button>
              )}
              <div className="pt-1 space-y-1">
                {availableCoupons.slice(0, 2).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => handleValidateCoupon(c.code)}
                    className="flex items-center gap-1.5 text-xs text-[#53625A] hover:text-[#1D6F42] cursor-pointer"
                  >
                    <Tag className="w-3 h-3" />
                    <span className="font-mono font-semibold">{c.code}</span>
                    <span>— {c.description}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 text-sm pt-3 border-t border-[#F0EDE3]">
              <div className="flex justify-between">
                <span className="text-[#53625A]">Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(cart.subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#1D6F42]">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span className="font-mono tabular-nums">−{formatCurrency(discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#53625A]">GST (5%)</span>
                <span className="font-mono tabular-nums">₹{tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#53625A]">Delivery fee</span>
                <span className="font-mono tabular-nums">
                  {cart.delivery_fee === 0 ? 'Free' : formatCurrency(cart.delivery_fee)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-base pt-2 border-t border-[#E6E3D8]">
                <span>Total</span>
                <span className="font-mono tabular-nums">₹{finalTotal.toFixed(2)}</span>
              </div>
            </div>

            <button
              onClick={() => onNavigate('checkout')}
              className="w-full py-3 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer"
            >
              Proceed to checkout
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

interface CheckoutPageProps {
  cart: CartState;
  addresses: Address[];
  appliedCoupon: { code: string; discount: number } | null;
  onOrderPlaced: (payload: {
    order: OrderRecord;
    items: OrderItem[];
    payment: { method: string; status: string; transaction_ref: string; amount: number };
  }) => void;
  onNavigate: (page: AppPage) => void;
}

export function CheckoutPage({
  cart,
  addresses,
  appliedCoupon,
  onOrderPlaced,
  onNavigate,
}: CheckoutPageProps) {
  const defaultAddr = addresses[0]
    ? `${addresses[0].street_address}, ${addresses[0].city} - ${addresses[0].postal_code}`
    : '';
  const [address, setAddress] = useState(defaultAddr);
  const [method, setMethod] = useState<'cod' | 'online_simulated'>('online_simulated');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const discount = appliedCoupon ? Math.min(appliedCoupon.discount, cart.subtotal) : 0;
  const taxable = Math.max(0, cart.subtotal - discount);
  const tax = Math.round(taxable * 0.05 * 10) / 10;
  const finalTotal = Math.round((taxable + tax + cart.delivery_fee) * 10) / 10;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        order: OrderRecord;
        items: OrderItem[];
        payment: { method: string; status: string; transaction_ref: string; amount: number };
      }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          delivery_address: address,
          payment_method: method,
          coupon_code: appliedCoupon?.code || null,
        }),
      });
      onOrderPlaced(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <button
          onClick={() => onNavigate('cart')}
          className="text-sm text-[#53625A] hover:text-[#14221B] cursor-pointer"
        >
          ← Back to cart
        </button>
        <h1 className="font-display text-3xl font-bold text-[#14221B] mt-2">Checkout & payment</h1>
      </div>

      <form onSubmit={handleSubmit} className="grid md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-7 space-y-6">
          <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#14221B]">Delivery address</h2>
            {addresses.length > 0 && (
              <div className="space-y-2">
                {addresses.map((a) => {
                  const full = `${a.street_address}, ${a.city} - ${a.postal_code}`;
                  return (
                    <button
                      type="button"
                      key={a.id}
                      onClick={() => setAddress(full)}
                      className={`w-full text-left p-3 rounded-lg border text-sm cursor-pointer ${
                        address === full ? 'border-[#1D6F42] bg-[#EDF6F0]' : 'border-[#E6E3D8]'
                      }`}
                    >
                      <div className="font-semibold text-[#14221B]">{a.label}</div>
                      <div className="text-xs text-[#53625A]">{full}</div>
                    </button>
                  );
                })}
              </div>
            )}
            <textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              rows={3}
              required
              placeholder="House/Flat number, street, landmark, city, and pincode"
              className="w-full px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DFDCD0] rounded-lg focus:outline-none focus:border-[#1D6F42]"
            />
          </div>

          <div className="bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#14221B]">Payment method</h2>
            <label
              className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer ${
                method === 'online_simulated' ? 'border-[#1D6F42] bg-[#EDF6F0]' : 'border-[#E6E3D8]'
              }`}
            >
              <input
                type="radio"
                name="pay_method"
                checked={method === 'online_simulated'}
                onChange={() => setMethod('online_simulated')}
                className="mt-1 accent-[#1D6F42]"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-semibold text-sm text-[#14221B]">
                  <CreditCard className="w-4 h-4 text-[#1D6F42]" />
                  Simulated Online Payment (Development)
                </div>
                <p className="text-xs text-[#53625A]">
                  Instant simulated confirmation with a generated transaction reference. No real card or bank payment is processed.
                </p>
              </div>
            </label>

            <label
              className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer ${
                method === 'cod' ? 'border-[#1D6F42] bg-[#EDF6F0]' : 'border-[#E6E3D8]'
              }`}
            >
              <input
                type="radio"
                name="pay_method"
                checked={method === 'cod'}
                onChange={() => setMethod('cod')}
                className="mt-1 accent-[#1D6F42]"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-semibold text-sm text-[#14221B]">
                  <Truck className="w-4 h-4 text-[#1D6F42]" />
                  Cash on Delivery (COD)
                </div>
                <p className="text-xs text-[#53625A]">Pay cash or UPI directly when your order arrives.</p>
              </div>
            </label>
          </div>
        </div>

        <aside className="md:col-span-5 bg-white border border-[#E6E3D8] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#14221B]">Summary</h2>
          <div className="divide-y divide-[#F0EDE3] text-sm">
            {cart.items.map((item) => (
              <div key={item.id} className="py-2 flex justify-between gap-2">
                <span className="text-[#14221B]">
                  {item.quantity}× {item.name}
                </span>
                <span className="font-mono tabular-nums shrink-0">{formatCurrency(item.line_total)}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1.5 text-sm pt-2 border-t border-[#E6E3D8]">
            <div className="flex justify-between text-[#53625A]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatCurrency(cart.subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-[#1D6F42]">
                <span>Discount</span>
                <span className="font-mono tabular-nums">−{formatCurrency(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#53625A]">
              <span>GST (5%)</span>
              <span className="font-mono tabular-nums">₹{tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[#53625A]">
              <span>Delivery</span>
              <span className="font-mono tabular-nums">
                {cart.delivery_fee === 0 ? 'Free' : formatCurrency(cart.delivery_fee)}
              </span>
            </div>
            <div className="flex justify-between font-bold text-base pt-2 border-t border-[#E6E3D8]">
              <span>Payable total</span>
              <span className="font-mono tabular-nums">₹{finalTotal.toFixed(2)}</span>
            </div>
          </div>
          <div className="text-xs font-mono tabular-nums text-[#1D6F42] bg-[#EDF6F0] p-3 rounded-lg">
            Tracks {cart.nutrition.calories} kcal · {cart.nutrition.protein_g}g protein today
          </div>
          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            {submitting ? 'Placing order...' : 'Confirm & place order'}
          </button>
        </aside>
      </form>
    </div>
  );
}

interface ConfirmationProps {
  confirmation: {
    order: OrderRecord;
    items: OrderItem[];
    payment: { method: string; status: string; transaction_ref: string; amount: number };
  };
  onNavigate: (page: AppPage) => void;
}

export function OrderConfirmationPage({ confirmation, onNavigate }: ConfirmationProps) {
  const { order, items, payment } = confirmation;
  return (
    <div className="max-w-2xl mx-auto px-4 py-12 space-y-6">
      <div className="bg-white border border-[#E6E3D8] rounded-2xl p-8 space-y-6">
        <div className="flex items-center gap-3 text-[#1D6F42]">
          <CheckCircle2 className="w-8 h-8 shrink-0" />
          <div>
            <h1 className="font-display text-2xl font-bold text-[#14221B]">Order confirmed</h1>
            <p className="text-sm text-[#53625A]">
              Order <strong className="font-mono text-[#14221B]">{order.order_code}</strong> is now being prepared.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 text-sm bg-[#FAF9F5] p-4 rounded-xl border border-[#ECE9DF]">
          <div>
            <div className="text-xs text-[#53625A]">Payment reference</div>
            <div className="font-mono font-semibold text-[#14221B]">{payment.transaction_ref}</div>
            <div className="text-xs text-[#53625A] mt-0.5">
              {payment.method === 'online_simulated' ? 'Simulated Online Payment' : 'Cash on Delivery'}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#53625A]">Logged nutrition</div>
            <div className="font-mono font-semibold text-[#1D6F42]">
              {order.total_calories} kcal · {order.total_protein_g}g protein
            </div>
            <div className="text-xs text-[#53625A] mt-0.5">Added to today’s nutrition history</div>
          </div>
        </div>

        <div className="divide-y divide-[#F0EDE3] text-sm">
          {items.map((item) => (
            <div key={item.id} className="py-2 flex justify-between">
              <span>
                {item.quantity}× {item.food_name}
              </span>
              <span className="font-mono tabular-nums">{formatCurrency(item.unit_price * item.quantity)}</span>
            </div>
          ))}
        </div>

        <div className="flex justify-between font-bold text-base pt-3 border-t border-[#E6E3D8]">
          <span>Total paid / due</span>
          <span className="font-mono tabular-nums">₹{Number(order.total_amount).toFixed(2)}</span>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => onNavigate('dashboard')}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg cursor-pointer"
          >
            View Nutrition Dashboard
          </button>
          <button
            onClick={() => onNavigate('orders')}
            className="px-5 py-2.5 text-sm font-semibold text-[#14221B] bg-[#F2F0E8] hover:bg-[#E6E3D8] rounded-lg cursor-pointer"
          >
            Order History
          </button>
        </div>
      </div>
    </div>
  );
}

interface OrdersPageProps {
  user: User | null;
  onNavigate: (page: AppPage) => void;
  onOrdersChanged: () => void;
}

export function OrdersHistoryPage({ user, onNavigate, onOrdersChanged }: OrdersPageProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = () => {
    if (!user) return;
    setLoading(true);
    apiRequest<{ orders: OrderRecord[] }>('/api/orders')
      .then((d) => setOrders(d.orders))
      .finally(() => setLoading(false));
  };

  useEffect(loadOrders, [user]);

  const cancelOrder = async (id: number) => {
    await apiRequest(`/api/orders/${id}/cancel`, { method: 'POST' });
    loadOrders();
    onOrdersChanged();
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#14221B]">Order history</h1>
        <p className="text-sm text-[#53625A]">Sign in to track your current and past orders.</p>
        <button
          onClick={() => onNavigate('login')}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D6F42] rounded-lg cursor-pointer"
        >
          Sign in
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="border-b border-[#E6E3D8] pb-4">
        <h1 className="font-display text-3xl font-bold text-[#14221B]">Order history</h1>
        <p className="text-sm text-[#53625A] mt-1">
          Cancelled orders are automatically removed from your nutrition tracking totals.
        </p>
      </div>

      {loading ? (
        <div className="h-40 bg-[#F2F0E8] rounded-xl animate-pulse" />
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#E6E3D8] rounded-xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[#14221B]">No orders yet</p>
          <button
            onClick={() => onNavigate('menu')}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#1D6F42] rounded-lg cursor-pointer"
          >
            Order your first meal
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div key={o.id} className="bg-white border border-[#E6E3D8] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#53625A]">
                    <span className="font-mono font-semibold text-[#14221B]">{o.order_code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{o.created_at.slice(0, 16).replace('T', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        o.order_status === 'cancelled'
                          ? 'text-[#B91C1C]'
                          : o.order_status === 'delivered'
                            ? 'text-[#15803D]'
                            : 'text-[#1D6F42]'
                      }`}
                    >
                      {formatOrderStatus(o.order_status)}
                    </span>
                  </div>
                  <p className="text-sm text-[#53625A] mt-1">{o.delivery_address}</p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-lg font-semibold tabular-nums text-[#14221B]">
                    ₹{Number(o.total_amount).toFixed(2)}
                  </div>
                  <div className="text-xs font-mono text-[#53625A]">
                    {o.transaction_ref || o.payment_status}
                  </div>
                </div>
              </div>

              <div className="text-sm text-[#14221B] bg-[#FAF9F5] p-3 rounded-lg border border-[#ECE9DF]">
                {(o.items || [])
                  .map((i) => `${i.quantity}× ${i.food_name}`)
                  .join(', ')}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#53625A]">
                <span className="font-mono tabular-nums">
                  {o.order_status === 'cancelled'
                    ? 'Excluded from daily nutrition totals'
                    : `Logged: ${o.total_calories} kcal · ${o.total_protein_g}g protein · ${o.total_carbs_g}g carbs`}
                </span>
                {o.order_status !== 'delivered' && o.order_status !== 'cancelled' && (
                  <button
                    onClick={() => cancelOrder(o.id)}
                    className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                  >
                    Cancel order
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
