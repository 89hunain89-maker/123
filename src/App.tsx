/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AdminPage } from './components/AdminPage';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutPage } from './components/CheckoutPage';
import { Footer } from './components/Footer';
import { Header, type AppView } from './components/Header';
import { HomePage } from './components/HomePage';
import { OrderConfirmationPage } from './components/OrderConfirmationPage';
import { ProductDetailPage } from './components/ProductDetailPage';
import { ShopPage } from './components/ShopPage';
import { SupportingPage } from './components/SupportingPages';
import { SEED_CATEGORIES, SEED_PRODUCTS } from './data/catalogSeed';
import type { CartItem, Category, Order, Product } from './types';

const CART_STORAGE_KEY = 'neonfit_cart_v1';

function loadSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        item &&
        typeof item.product_id === 'string' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Navigation & Shop filters
  const [shopFilterCategory, setShopFilterCategory] = useState<string>('all');
  const [shopSearch, setShopSearch] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Cart state persisted across navigation & reloads
  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [cartOpen, setCartOpen] = useState(false);

  const fetchCatalogue = useCallback(async () => {
    try {
      setLoadError(null);
      const [catRes, prodRes] = await Promise.all([
        fetch('/api/categories'),
        fetch('/api/products'),
      ]);
      const catCt = catRes.headers.get('content-type') || '';
      const prodCt = prodRes.headers.get('content-type') || '';
      if (catRes.ok && prodRes.ok && catCt.includes('application/json') && prodCt.includes('application/json')) {
        const catData = await catRes.json();
        const prodData = await prodRes.json();
        if (Array.isArray(catData.categories) && catData.categories.length > 0) {
          setCategories(catData.categories);
        }
        if (Array.isArray(prodData.products) && prodData.products.length > 0) {
          setProducts(prodData.products);
          const validIds = new Set(
            (prodData.products as Product[]).map((p) => p.product_id)
          );
          setCart((prev) => prev.filter((item) => validIds.has(item.product_id)));
        }
      }
    } catch {
      // Keep seeded catalogue active if backend API is temporarily unavailable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalogue();
  }, [fetchCatalogue]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderRef = params.get('order_ref');
    if (!orderRef) return;

    fetch(`/api/orders/${encodeURIComponent(orderRef.trim())}`)
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { order?: Order };
      })
      .then((data) => {
        if (data?.order) {
          setConfirmedOrder(data.order);
          if (data.order.payment.payment_status === 'Paid') {
            setCart([]);
          }
          setView('confirmation');
          window.history.replaceState({}, '', window.location.pathname);
        }
      })
      .catch(() => {
        // Ignore transient lookup errors
      });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const navigate = (nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateShop = (opts?: { categoryId?: string; search?: string }) => {
    setShopFilterCategory(opts?.categoryId ?? 'all');
    setShopSearch(opts?.search ?? '');
    navigate('shop');
  };

  const handleSelectProduct = (product: Product) => {
    setSelectedProductId(product.product_id);
    navigate('product');
  };

  const handleAddToCart = (product: Product, quantity = 1) => {
    if (product.stock_quantity <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product_id === product.product_id);
      if (existing) {
        const nextQty = Math.min(product.stock_quantity, existing.quantity + quantity);
        return prev.map((i) =>
          i.product_id === product.product_id ? { ...i, quantity: nextQty } : i
        );
      }
      return [
        ...prev,
        {
          product_id: product.product_id,
          quantity: Math.min(product.stock_quantity, Math.max(1, quantity)),
        },
      ];
    });
  };

  const handleBuyNow = (product: Product, quantity: number) => {
    handleAddToCart(product, quantity);
    navigate('checkout');
  };

  const handleUpdateCartQuantity = (productId: string, nextQuantity: number) => {
    if (nextQuantity <= 0) {
      setCart((prev) => prev.filter((i) => i.product_id !== productId));
      return;
    }
    const product = products.find((p) => p.product_id === productId);
    const maxStock = product ? product.stock_quantity : nextQuantity;
    setCart((prev) =>
      prev.map((i) =>
        i.product_id === productId ? { ...i, quantity: Math.min(maxStock, nextQuantity) } : i
      )
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product_id !== productId));
  };

  const handleOrderConfirmed = (order: Order) => {
    setConfirmedOrder(order);
    setCart([]);
    fetchCatalogue();
    navigate('confirmation');
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const selectedProduct = products.find((p) => p.product_id === selectedProductId) || products[0];

  return (
    <div className="flex min-h-screen flex-col bg-[#10141C] text-[#F4F6F8]">
      <Header
        currentView={view}
        cartCount={cartCount}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {loading ? (
          <div className="mx-auto max-w-[1280px] px-4 py-16 text-center text-sm text-[#A5AFBD]">
            Loading NeonFit Gym Store...
          </div>
        ) : loadError ? (
          <div className="mx-auto max-w-[700px] px-4 py-16 text-center">
            <p className="text-base font-semibold text-rose-300">{loadError}</p>
            <button
              type="button"
              onClick={fetchCatalogue}
              className="mt-4 rounded-lg bg-[#D7FF3F] px-5 py-2.5 text-sm font-semibold text-[#10141C] cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {view === 'home' && (
              <HomePage
                categories={categories}
                products={products}
                onNavigateShop={handleNavigateShop}
                onSelectProduct={handleSelectProduct}
                onAddToCart={handleAddToCart}
              />
            )}

            {view === 'shop' && (
              <ShopPage
                key={`${shopFilterCategory}-${shopSearch}`}
                categories={categories}
                products={products}
                initialCategoryId={shopFilterCategory}
                initialSearch={shopSearch}
                onSelectProduct={handleSelectProduct}
                onAddToCart={handleAddToCart}
              />
            )}

            {view === 'product' && selectedProduct && (
              <ProductDetailPage
                key={selectedProduct.product_id}
                product={selectedProduct}
                category={categories.find((c) => c.category_id === selectedProduct.category_id)}
                relatedProducts={products
                  .filter(
                    (p) =>
                      p.category_id === selectedProduct.category_id &&
                      p.product_id !== selectedProduct.product_id &&
                      p.active_status
                  )
                  .slice(0, 3)}
                onBackToShop={() => navigate('shop')}
                onSelectProduct={handleSelectProduct}
                onAddToCart={handleAddToCart}
                onBuyNow={handleBuyNow}
              />
            )}

            {view === 'checkout' && (
              <CheckoutPage
                items={cart}
                products={products}
                onBackToShop={() => navigate('shop')}
                onOrderConfirmed={handleOrderConfirmed}
              />
            )}

            {view === 'confirmation' && confirmedOrder && (
              <OrderConfirmationPage
                order={confirmedOrder}
                onContinueShopping={() => navigate('shop')}
                onViewShippingPolicy={() => navigate('shipping')}
              />
            )}

            {view === 'confirmation' && !confirmedOrder && (
              <div className="mx-auto max-w-lg px-4 py-16 text-center">
                <p className="text-sm text-[#A5AFBD]">No recent order to display.</p>
                <button
                  type="button"
                  onClick={() => navigate('shop')}
                  className="mt-4 rounded-lg bg-[#D7FF3F] px-5 py-2.5 text-sm font-semibold text-[#10141C] cursor-pointer"
                >
                  Browse Shop
                </button>
              </div>
            )}

            {(view === 'about' ||
              view === 'contact' ||
              view === 'shipping' ||
              view === 'returns' ||
              view === 'privacy' ||
              view === 'terms') && (
              <SupportingPage
                view={view}
                onNavigate={navigate}
                onOrderFound={(ord) => {
                  setConfirmedOrder(ord);
                  navigate('confirmation');
                }}
              />
            )}

            {view === 'admin' && <AdminPage onCatalogUpdated={fetchCatalogue} />}
          </>
        )}
      </main>

      <Footer onNavigate={navigate} />

      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        products={products}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onGoToShop={() => navigate('shop')}
        onGoToCheckout={() => navigate('checkout')}
      />
    </div>
  );
}
