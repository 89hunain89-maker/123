import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Edit3,
  FolderPlus,
  KeyRound,
  LogOut,
  Package,
  Plus,
  RotateCcw,
  ShoppingCart,
  X,
} from 'lucide-react';
import type { Category, Order, OrderStatus, Product } from '../types';
import { formatPKR } from '../types';

interface AdminPageProps {
  onCatalogUpdated: () => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Dispatched',
  'Delivered',
  'Cancelled',
  'Refunded',
];

export const AdminPage: React.FC<AdminPageProps> = ({ onCatalogUpdated }) => {
  // Token kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<'products' | 'orders'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Filters
  const [productQuery, setProductQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | OrderStatus>('ALL');

  // Product editor modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [prodForm, setProdForm] = useState({
    name: '',
    category_id: '',
    price_pkr: '',
    stock_quantity: '',
    sku: '',
    short_description: '',
    description: '',
    weight: '',
    dimensions: '',
    material: '',
    warranty: '',
    image_url: '',
    heavy_freight: false,
    featured: false,
  });

  // Category creation
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((d: { needsSetup?: boolean }) => setNeedsSetup(Boolean(d.needsSetup)))
      .catch(() => setNeedsSetup(false));
  }, []);

  const loadAdminData = useCallback(async (authToken: string) => {
    setLoadingData(true);
    setErrorBanner(null);
    try {
      const [prodRes, ordRes] = await Promise.all([
        fetch('/api/admin/products', {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
        fetch('/api/admin/orders', {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
      ]);

      if (prodRes.status === 401 || ordRes.status === 401) {
        setToken(null);
        setAuthError('Admin session expired. Please sign in again.');
        return;
      }

      const prodData = await prodRes.json();
      const ordData = await ordRes.json();
      setProducts(prodData.products || []);
      setCategories(prodData.categories || []);
      setOrders(ordData.orders || []);
    } catch {
      setErrorBanner('Failed to load admin records.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadAdminData(token);
    }
  }, [token, loadAdminData]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcode.trim().length < 8) {
      setAuthError('Passcode must be at least 8 characters.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('Passcodes do not match.');
      return;
    }

    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Unable to save admin passcode.');
        return;
      }
      setNeedsSetup(false);
      setToken(data.token);
      setPasscode('');
      setConfirmPasscode('');
    } catch {
      setAuthError('Network error while setting up admin access.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Invalid passcode.');
        return;
      }
      setToken(data.token);
      setPasscode('');
    } catch {
      setAuthError('Network error while signing in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const openCreateProduct = () => {
    setEditingProduct(null);
    setCreatingProduct(true);
    setProdForm({
      name: '',
      category_id: categories[0]?.category_id || '',
      price_pkr: '',
      stock_quantity: '10',
      sku: '',
      short_description: '',
      description: '',
      weight: '',
      dimensions: '',
      material: '',
      warranty: '1-year structural warranty',
      image_url: '',
      heavy_freight: false,
      featured: false,
    });
  };

  const openEditProduct = (p: Product) => {
    setCreatingProduct(false);
    setEditingProduct(p);
    setProdForm({
      name: p.name,
      category_id: p.category_id,
      price_pkr: String(p.price_pkr),
      stock_quantity: String(p.stock_quantity),
      sku: p.sku,
      short_description: p.short_description,
      description: p.description,
      weight: p.specifications.weight,
      dimensions: p.specifications.dimensions,
      material: p.specifications.material,
      warranty: p.warranty,
      image_url: p.images[0] || '',
      heavy_freight: p.heavy_freight,
      featured: p.featured,
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setErrorBanner(null);

    const payload = {
      name: prodForm.name.trim(),
      category_id: prodForm.category_id,
      price_pkr: Number(prodForm.price_pkr),
      stock_quantity: Number(prodForm.stock_quantity),
      sku: prodForm.sku.trim(),
      short_description: prodForm.short_description.trim(),
      description: prodForm.description.trim(),
      warranty: prodForm.warranty.trim(),
      heavy_freight: prodForm.heavy_freight,
      featured: prodForm.featured,
      images: prodForm.image_url.trim() ? [prodForm.image_url.trim()] : undefined,
      specifications: {
        weight: prodForm.weight.trim() || 'Standard spec',
        dimensions: prodForm.dimensions.trim() || 'Standard footprint',
        material: prodForm.material.trim() || 'Powder-coated steel',
        usage_tier: 'Home & Commercial Gym',
      },
    };

    try {
      const url = editingProduct
        ? `/api/admin/products/${editingProduct.product_id}`
        : '/api/admin/products';
      const method = editingProduct ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || 'Failed to save product.');
        return;
      }

      setCreatingProduct(false);
      setEditingProduct(null);
      setStatusMessage(
        editingProduct ? `Updated "${data.product.name}".` : `Created "${data.product.name}".`
      );
      await loadAdminData(token);
      onCatalogUpdated();
    } catch {
      setErrorBanner('Network error while saving product.');
    }
  };

  const handleToggleArchive = async (p: Product) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/products/${p.product_id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active_status: !p.active_status }),
      });
      if (res.ok) {
        setStatusMessage(
          p.active_status ? `Archived "${p.name}".` : `Restored "${p.name}" to active catalogue.`
        );
        await loadAdminData(token);
        onCatalogUpdated();
      }
    } catch {
      setErrorBanner('Failed to update archive status.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newCatName.trim()) return;
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          category_name: newCatName.trim(),
          description: newCatDesc.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || 'Unable to add category.');
        return;
      }
      setNewCatName('');
      setNewCatDesc('');
      setStatusMessage(`Added category "${data.category.category_name}".`);
      await loadAdminData(token);
      onCatalogUpdated();
    } catch {
      setErrorBanner('Network error while adding category.');
    }
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ order_status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || 'Unable to update order status.');
        return;
      }
      setStatusMessage(`Order ${data.order.order_reference} updated to ${nextStatus}.`);
      await loadAdminData(token);
    } catch {
      setErrorBanner('Network error while updating order status.');
    }
  };

  // Unauthenticated view: First-run setup or Sign In
  if (!token) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-7">
          <div className="flex items-center gap-2.5 text-[#27E0D0]">
            <KeyRound className="h-5 w-5" />
            <span className="text-xs font-medium">Restricted Store Operations</span>
          </div>

          <h1 className="mt-2 font-display text-2xl font-bold text-[#F4F6F8]">
            {needsSetup ? 'Claim NeonFit Admin Access' : 'NeonFit Admin Sign In'}
          </h1>
          <p className="mt-1.5 text-sm text-[#A5AFBD]">
            {needsSetup
              ? 'Set your initial store admin passcode to manage products, inventory, categories, and Pakistan orders.'
              : 'Enter your store admin passcode to manage inventory and orders.'}
          </p>

          {authError && (
            <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-950/35 p-3 text-xs text-rose-200">
              {authError}
            </div>
          )}

          {needsSetup === null ? (
            <p className="mt-6 text-sm text-[#A5AFBD]">Checking admin configuration...</p>
          ) : needsSetup ? (
            <form onSubmit={handleSetup} className="mt-5 space-y-4">
              <div>
                <label htmlFor="adm-setup-pass" className="block text-xs font-medium text-[#A5AFBD]">
                  New Admin Passcode (min 8 characters)
                </label>
                <input
                  id="adm-setup-pass"
                  type="password"
                  required
                  minLength={8}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3.5 text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="adm-setup-confirm" className="block text-xs font-medium text-[#A5AFBD]">
                  Confirm Passcode
                </label>
                <input
                  id="adm-setup-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3.5 text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="min-h-[44px] w-full rounded-lg bg-[#D7FF3F] px-5 py-2.5 text-sm font-semibold text-[#10141C] hover:bg-[#e5ff78] cursor-pointer"
              >
                {authBusy ? 'Saving...' : 'Claim Admin Access'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label htmlFor="adm-login-pass" className="block text-xs font-medium text-[#A5AFBD]">
                  Admin Passcode
                </label>
                <input
                  id="adm-login-pass"
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3.5 text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="min-h-[44px] w-full rounded-lg bg-[#D7FF3F] px-5 py-2.5 text-sm font-semibold text-[#10141C] hover:bg-[#e5ff78] cursor-pointer"
              >
                {authBusy ? 'Verifying...' : 'Sign In'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const filteredProducts = products.filter((p) => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
  });

  const filteredOrders =
    orderStatusFilter === 'ALL'
      ? orders
      : orders.filter((o) => o.order_status === orderStatusFilter);

  const totalRevenue = orders
    .filter((o) => o.order_status !== 'Cancelled' && o.order_status !== 'Refunded')
    .reduce((sum, o) => sum + o.total_pkr, 0);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#263144] pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F4F6F8]">
            Store Admin Console
          </h1>
          <p className="mt-1 text-sm text-[#A5AFBD]">
            Manage gym equipment inventory, categories, PKR pricing, and Pakistan orders.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-lg border border-[#263144] bg-[#1A2230] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                activeTab === 'products'
                  ? 'bg-[#D7FF3F] text-[#10141C]'
                  : 'text-[#A5AFBD] hover:text-[#F4F6F8]'
              }`}
            >
              <Package className="h-3.5 w-3.5" />
              <span>Products ({products.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-[#D7FF3F] text-[#10141C]'
                  : 'text-[#A5AFBD] hover:text-[#F4F6F8]'
              }`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Orders ({orders.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setToken(null)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#263144] bg-[#1A2230] px-3.5 text-xs font-medium text-[#A5AFBD] hover:text-[#F4F6F8] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Feedback banners */}
      {statusMessage && (
        <div className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-[#27E0D0]/40 bg-[#1A2230] px-4 py-3 text-xs text-[#27E0D0]">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {statusMessage}
          </span>
          <button type="button" onClick={() => setStatusMessage(null)} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorBanner && (
        <div className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-rose-500/40 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
          <span>{errorBanner}</span>
          <button type="button" onClick={() => setErrorBanner(null)} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-4">
          <p className="text-xs text-[#A5AFBD]">Active Catalogue</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#F4F6F8] tabular-nums">
            {products.filter((p) => p.active_status).length}
          </p>
        </div>
        <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-4">
          <p className="text-xs text-[#A5AFBD]">Low / Zero Stock</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#27E0D0] tabular-nums">
            {products.filter((p) => p.active_status && p.stock_quantity <= 5).length}
          </p>
        </div>
        <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-4">
          <p className="text-xs text-[#A5AFBD]">Total Orders</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#F4F6F8] tabular-nums">
            {orders.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-4">
          <p className="text-xs text-[#A5AFBD]">Gross Order Value</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#D7FF3F] tabular-nums">
            {formatPKR(totalRevenue)}
          </p>
        </div>
      </div>

      {loadingData ? (
        <p className="mt-8 text-sm text-[#A5AFBD]">Loading store data...</p>
      ) : activeTab === 'products' ? (
        <div className="mt-8 space-y-6">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <input
              type="search"
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
              placeholder="Filter products by name or SKU..."
              className="h-10 w-full max-w-sm rounded-lg border border-[#2A3548] bg-[#1A2230] px-3.5 text-sm text-[#F4F6F8] placeholder-[#A5AFBD] focus:border-[#27E0D0] focus:outline-none"
            />
            <button
              type="button"
              onClick={openCreateProduct}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D7FF3F] px-4 py-2 text-xs font-semibold text-[#10141C] hover:bg-[#e5ff78] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Product</span>
            </button>
          </div>

          {/* Products Table */}
          <div className="overflow-x-auto rounded-xl border border-[#263144] bg-[#1A2230]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#263144] text-xs text-[#A5AFBD]">
                <tr>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 text-right font-medium">Price (PKR)</th>
                  <th className="px-4 py-3 text-right font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263144]">
                {filteredProducts.map((p) => {
                  const cat = categories.find((c) => c.category_id === p.category_id);
                  return (
                    <tr key={p.product_id} className={!p.active_status ? 'opacity-60' : ''}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#F4F6F8]">{p.name}</p>
                        <p className="font-mono text-xs text-[#A5AFBD]">{p.sku}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#A5AFBD]">
                        {cat?.category_name || p.category_id}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-[#D7FF3F] tabular-nums">
                        {formatPKR(p.price_pkr)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#F4F6F8] tabular-nums">
                        {p.stock_quantity}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className={p.active_status ? 'text-[#27E0D0]' : 'text-[#A5AFBD]'}>
                          {p.active_status ? 'Active' : 'Archived'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#2A3548] bg-[#10141C] px-2.5 py-1.5 text-xs text-[#F4F6F8] hover:border-[#27E0D0] cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleArchive(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#2A3548] bg-[#10141C] px-2.5 py-1.5 text-xs text-[#A5AFBD] hover:text-[#F4F6F8] cursor-pointer"
                          >
                            {p.active_status ? (
                              <>
                                <Archive className="h-3.5 w-3.5" />
                                <span>Archive</span>
                              </>
                            ) : (
                              <>
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Restore</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Manage Categories */}
          <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#F4F6F8]">
              <FolderPlus className="h-4 w-4 text-[#27E0D0]" />
              <span>Manage Categories</span>
            </h2>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#A5AFBD]">
              {categories.map((c) => (
                <span key={c.category_id} className="rounded border border-[#263144] bg-[#10141C] px-2.5 py-1 text-[#F4F6F8]">
                  {c.category_name}
                </span>
              ))}
            </div>
            <form onSubmit={handleAddCategory} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category name (e.g. Recovery & Mobility)"
                className="h-10 flex-1 rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8] placeholder-[#A5AFBD]"
              />
              <input
                type="text"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Short description"
                className="h-10 flex-1 rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8] placeholder-[#A5AFBD]"
              />
              <button
                type="submit"
                className="h-10 rounded-lg border border-[#27E0D0] px-4 text-xs font-semibold text-[#27E0D0] hover:bg-[#27E0D0] hover:text-[#10141C] whitespace-nowrap cursor-pointer"
              >
                Add Category
              </button>
            </form>
          </div>
        </div>
      ) : (
        /* Orders Tab (FR-10) */
        <div className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[#F4F6F8]">
              Customer Orders
            </h2>
            <div className="flex items-center gap-2">
              <label htmlFor="ord-filter" className="text-xs text-[#A5AFBD]">
                Status:
              </label>
              <select
                id="ord-filter"
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value as 'ALL' | OrderStatus)}
                className="h-9 rounded-lg border border-[#2A3548] bg-[#1A2230] px-3 text-xs text-[#F4F6F8]"
              >
                <option value="ALL">All Orders</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-10 text-center text-sm text-[#A5AFBD]">
              No orders found for this status filter yet. Place a test order from the storefront to inspect order workflows.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <div
                  key={order.order_id}
                  className="rounded-xl border border-[#263144] bg-[#1A2230] p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#263144] pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#A5AFBD]">
                        <span className="font-mono font-semibold text-[#F4F6F8]">
                          {order.order_reference}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(order.created_at).toLocaleString()}</span>
                        <span aria-hidden="true">·</span>
                        <span>{order.payment.method === 'COD' ? 'Cash on Delivery' : 'Card Gateway'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#27E0D0]">
                          Payment: {order.payment.payment_status} ({order.payment.transaction_reference})
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-[#F4F6F8]">
                        {order.customer.full_name} ·{' '}
                        <span className="font-mono text-xs text-[#A5AFBD]">{order.customer.mobile}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-[#A5AFBD]">
                        {order.address.street_address}, {order.address.area}, {order.address.city} ({order.address.province})
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-mono text-base font-bold text-[#D7FF3F] tabular-nums">
                          {formatPKR(order.total_pkr)}
                        </p>
                        <p className="text-[11px] text-[#A5AFBD]">{order.courier_name}</p>
                      </div>

                      <select
                        aria-label={`Update status for ${order.order_reference}`}
                        value={order.order_status}
                        onChange={(e) =>
                          handleOrderStatusChange(order.order_id, e.target.value as OrderStatus)
                        }
                        className="h-9 rounded-lg border border-[#2A3548] bg-[#10141C] px-2.5 text-xs font-medium text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#A5AFBD]">
                    {order.items.map((item) => (
                      <span key={item.order_item_id}>
                        {item.quantity}× {item.product_name} ({formatPKR(item.line_total)})
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Product Add/Edit Modal */}
      {(creatingProduct || editingProduct) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? 'Edit product' : 'Add product'}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#2A3548] bg-[#1A2230] p-6">
            <div className="flex items-center justify-between border-b border-[#263144] pb-4">
              <h2 className="font-display text-xl font-bold text-[#F4F6F8]">
                {editingProduct ? `Edit ${editingProduct.name}` : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCreatingProduct(false);
                  setEditingProduct(null);
                }}
                className="rounded p-1 text-[#A5AFBD] hover:text-[#F4F6F8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#A5AFBD]">Product Name *</label>
                <input
                  type="text"
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A5AFBD]">Category *</label>
                <select
                  value={prodForm.category_id}
                  onChange={(e) => setProdForm({ ...prodForm, category_id: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8]"
                >
                  {categories.map((c) => (
                    <option key={c.category_id} value={c.category_id}>
                      {c.category_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A5AFBD]">SKU</label>
                <input
                  type="text"
                  value={prodForm.sku}
                  onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                  placeholder="NF-BAR-019"
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 font-mono text-sm text-[#F4F6F8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A5AFBD]">Price (PKR) *</label>
                <input
                  type="number"
                  required
                  min={100}
                  value={prodForm.price_pkr}
                  onChange={(e) => setProdForm({ ...prodForm, price_pkr: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 font-mono text-sm text-[#F4F6F8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A5AFBD]">Stock Quantity *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={prodForm.stock_quantity}
                  onChange={(e) => setProdForm({ ...prodForm, stock_quantity: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 font-mono text-sm text-[#F4F6F8]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#A5AFBD]">Short Description</label>
                <input
                  type="text"
                  value={prodForm.short_description}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, short_description: e.target.value })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#A5AFBD]">Full Description</label>
                <textarea
                  rows={3}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#2A3548] bg-[#10141C] p-3 text-sm text-[#F4F6F8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A5AFBD]">Weight Spec</label>
                <input
                  type="text"
                  value={prodForm.weight}
                  onChange={(e) => setProdForm({ ...prodForm, weight: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A5AFBD]">Dimensions</label>
                <input
                  type="text"
                  value={prodForm.dimensions}
                  onChange={(e) => setProdForm({ ...prodForm, dimensions: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A5AFBD]">Warranty</label>
                <input
                  type="text"
                  value={prodForm.warranty}
                  onChange={(e) => setProdForm({ ...prodForm, warranty: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A5AFBD]">
                  Product Image Path or HTTPS URL
                </label>
                <input
                  type="text"
                  value={prodForm.image_url}
                  onChange={(e) => setProdForm({ ...prodForm, image_url: e.target.value })}
                  placeholder="/src/assets/images/..."
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8]"
                />
              </div>

              <div className="flex items-center gap-6 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#F4F6F8]">
                  <input
                    type="checkbox"
                    checked={prodForm.heavy_freight}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, heavy_freight: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#27E0D0]"
                  />
                  <span>Requires Heavy Equipment Freight</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#F4F6F8]">
                  <input
                    type="checkbox"
                    checked={prodForm.featured}
                    onChange={(e) => setProdForm({ ...prodForm, featured: e.target.checked })}
                    className="h-4 w-4 accent-[#D7FF3F]"
                  />
                  <span>Featured on Home</span>
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-[#263144] pt-4 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreatingProduct(false);
                    setEditingProduct(null);
                  }}
                  className="h-10 rounded-lg border border-[#2A3548] px-4 text-xs font-medium text-[#A5AFBD] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-[#D7FF3F] px-5 text-xs font-semibold text-[#10141C] hover:bg-[#e5ff78] cursor-pointer"
                >
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
