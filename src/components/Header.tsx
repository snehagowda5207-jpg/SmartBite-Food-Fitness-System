import type { AppPage, User } from '../types.ts';
import { ShoppingBag, Menu, X } from 'lucide-react';
import { useState } from 'react';

interface HeaderProps {
  currentPage: AppPage;
  user: User | null;
  cartCount: number;
  onNavigate: (page: AppPage) => void;
}

export function Header({ currentPage, user, cartCount, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ label: string; page: AppPage }> = user
    ? user.role === 'admin'
      ? [
          { label: 'Admin', page: 'admin-dashboard' },
          { label: 'Restaurants', page: 'restaurants' },
          { label: 'Menu', page: 'menu' },
          { label: 'Orders', page: 'orders' },
          { label: 'About', page: 'about' },
        ]
      : [
          { label: 'Restaurants', page: 'restaurants' },
          { label: 'Menu', page: 'menu' },
          { label: 'Dashboard', page: 'dashboard' },
          { label: 'Nutrition', page: 'nutrition' },
          { label: 'Orders', page: 'orders' },
        ]
    : [
        { label: 'Restaurants', page: 'restaurants' },
        { label: 'Menu', page: 'menu' },
        { label: 'Nutrition', page: 'nutrition' },
        { label: 'About', page: 'about' },
        { label: 'Admin', page: 'admin-login' },
      ];

  const handleNav = (page: AppPage) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F5]/95 backdrop-blur-sm border-b border-[#E6E3D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          onClick={() => handleNav('home')}
          className="font-display text-xl font-bold tracking-tight text-[#14221B] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D6F42]"
        >
          SmartBite
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#53625A]">
          {navItems.map((item) => {
            const active =
              currentPage === item.page ||
              (item.page === 'restaurants' && currentPage === 'restaurant-detail') ||
              (item.page === 'menu' && currentPage === 'food-detail');
            return (
              <button
                key={item.page}
                onClick={() => handleNav(item.page)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'text-[#14221B] font-semibold'
                    : 'hover:text-[#14221B]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[2px] h-[2px] bg-[#1D6F42] rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              onClick={() => handleNav('cart')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">Cart ({cartCount})</span>
            </button>
          ) : (
            <button
              onClick={() => handleNav('login')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D6F42] hover:bg-[#165834] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 text-[#14221B] rounded-lg hover:bg-[#F2F0E8] cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E6E3D8] bg-[#FAF9F5] px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.page}
              onClick={() => handleNav(item.page)}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#14221B] rounded-lg hover:bg-[#F2F0E8]"
            >
              {item.label}
            </button>
          ))}
          {!user && (
            <button
              onClick={() => handleNav('cart')}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-[#1D6F42] rounded-lg hover:bg-[#EDF6F0]"
            >
              Cart ({cartCount})
            </button>
          )}
        </div>
      )}
    </header>
  );
}
