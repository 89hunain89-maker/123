import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

export type AppView =
  | 'home'
  | 'shop'
  | 'product'
  | 'checkout'
  | 'confirmation'
  | 'shipping'
  | 'returns'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'admin';

interface HeaderProps {
  currentView: AppView;
  cartCount: number;
  onNavigate: (view: AppView) => void;
  onOpenCart: () => void;
}

const NAV_ITEMS: { view: AppView; label: string }[] = [
  { view: 'home', label: 'Home' },
  { view: 'shop', label: 'Shop' },
  { view: 'shipping', label: 'Delivery' },
  { view: 'contact', label: 'Support' },
  { view: 'admin', label: 'Admin' },
];

export const Header: React.FC<HeaderProps> = ({
  currentView,
  cartCount,
  onNavigate,
  onOpenCart,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (view: AppView) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#263144] bg-[#10141C]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-xl font-extrabold tracking-tight text-[#F4F6F8] whitespace-nowrap shrink-0 cursor-pointer"
        >
          NEON<span className="text-[#D7FF3F]">FIT</span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              currentView === item.view ||
              (item.view === 'shop' && currentView === 'product');
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'text-[#27E0D0]'
                    : 'text-[#A5AFBD] hover:text-[#F4F6F8]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#27E0D0]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping cart with ${cartCount} items`}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D7FF3F] px-4 py-2 text-sm font-semibold text-[#10141C] transition-transform duration-150 hover:bg-[#e2ff6b] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" strokeWidth={2.2} />
            <span className="tabular-nums">Cart ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#2A3548] bg-[#1A2230] text-[#F4F6F8] md:hidden cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#263144] bg-[#1A2230] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = currentView === item.view;
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNav(item.view)}
                  className={`flex min-h-[44px] items-center rounded-md px-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#212B3D] text-[#27E0D0]'
                      : 'text-[#F4F6F8] hover:bg-[#212B3D]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
};
