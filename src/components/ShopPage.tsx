import React, { useMemo, useState } from 'react';
import { Check, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import type { Category, Product } from '../types';
import { formatPKR } from '../types';
import { ProductVisual } from './ProductVisual';

interface ShopPageProps {
  categories: Category[];
  products: Product[];
  initialCategoryId?: string;
  initialSearch?: string;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity?: number) => void;
}

type SortOption = 'featured' | 'price_asc' | 'price_desc';

export const ShopPage: React.FC<ShopPageProps> = ({
  categories,
  products,
  initialCategoryId = 'all',
  initialSearch = '',
  onSelectProduct,
  onAddToCart,
}) => {
  const [search, setSearch] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategoryId);
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [addedId, setAddedId] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minPrice ? Number(minPrice) : 0;
    const max = maxPrice ? Number(maxPrice) : Infinity;

    const list = products.filter((p) => {
      if (!p.active_status) return false;
      if (selectedCategory !== 'all' && p.category_id !== selectedCategory) return false;
      if (inStockOnly && p.stock_quantity <= 0) return false;
      if (q) {
        const matches =
          p.name.toLowerCase().includes(q) ||
          p.short_description.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (!Number.isNaN(min) && p.price_pkr < min) return false;
      if (!Number.isNaN(max) && p.price_pkr > max) return false;
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.price_pkr - b.price_pkr);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.price_pkr - a.price_pkr);
    }
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [products, search, selectedCategory, minPrice, maxPrice, inStockOnly, sortBy]);

  const applyPricePreset = (min: string, max: string) => {
    setMinPrice(min);
    setMaxPrice(max);
  };

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('all');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(false);
    setSortBy('featured');
  };

  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    onAddToCart(product, 1);
    setAddedId(product.product_id);
    window.setTimeout(() => setAddedId(null), 1100);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#263144] pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#F4F6F8]">
            Gym Equipment Catalogue
          </h1>
          <p className="mt-1 text-sm text-[#A5AFBD]">
            Showing <span className="font-mono text-[#F4F6F8] tabular-nums">{filteredProducts.length}</span>{' '}
            of <span className="font-mono text-[#F4F6F8] tabular-nums">{products.filter((p) => p.active_status).length}</span>{' '}
            active products in PKR
          </p>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-[240px] sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#A5AFBD]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or SKU..."
              aria-label="Search products"
              className="h-10 w-full rounded-lg border border-[#2A3548] bg-[#1A2230] pr-3 pl-9 text-sm text-[#F4F6F8] placeholder-[#A5AFBD] focus:border-[#27E0D0] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="shop-sort" className="text-xs text-[#A5AFBD] whitespace-nowrap">
              Sort by
            </label>
            <select
              id="shop-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 rounded-lg border border-[#2A3548] bg-[#1A2230] px-3 text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
            >
              <option value="featured">Featured / Recommended</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Category & Price Filters */}
      <div className="mt-6 flex flex-col gap-5 rounded-xl border border-[#263144] bg-[#1A2230] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#A5AFBD]">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#27E0D0]" />
            Categories:
          </span>
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#D7FF3F] text-[#10141C]'
                : 'bg-[#10141C] text-[#A5AFBD] hover:text-[#F4F6F8]'
            }`}
          >
            All Equipment
          </button>
          {categories.map((cat) => (
            <button
              key={cat.category_id}
              type="button"
              onClick={() => setSelectedCategory(cat.category_id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat.category_id
                  ? 'bg-[#D7FF3F] text-[#10141C]'
                  : 'bg-[#10141C] text-[#A5AFBD] hover:text-[#F4F6F8]'
              }`}
            >
              {cat.category_name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#263144] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#A5AFBD]">Price (PKR):</span>
            <button
              type="button"
              onClick={() => applyPricePreset('', '')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                !minPrice && !maxPrice
                  ? 'bg-[#212B3D] text-[#27E0D0] border border-[#27E0D0]/50'
                  : 'bg-[#10141C] text-[#A5AFBD] hover:text-[#F4F6F8]'
              }`}
            >
              Any
            </button>
            <button
              type="button"
              onClick={() => applyPricePreset('', '15000')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                minPrice === '' && maxPrice === '15000'
                  ? 'bg-[#212B3D] text-[#27E0D0] border border-[#27E0D0]/50'
                  : 'bg-[#10141C] text-[#A5AFBD] hover:text-[#F4F6F8]'
              }`}
            >
              Under 15,000
            </button>
            <button
              type="button"
              onClick={() => applyPricePreset('15000', '75000')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                minPrice === '15000' && maxPrice === '75000'
                  ? 'bg-[#212B3D] text-[#27E0D0] border border-[#27E0D0]/50'
                  : 'bg-[#10141C] text-[#A5AFBD] hover:text-[#F4F6F8]'
              }`}
            >
              15,000 – 75,000
            </button>
            <button
              type="button"
              onClick={() => applyPricePreset('75000', '')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                minPrice === '75000' && maxPrice === ''
                  ? 'bg-[#212B3D] text-[#27E0D0] border border-[#27E0D0]/50'
                  : 'bg-[#10141C] text-[#A5AFBD] hover:text-[#F4F6F8]'
              }`}
            >
              75,000+
            </button>

            <div className="flex items-center gap-1.5 pl-1">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min"
                aria-label="Minimum price in PKR"
                className="h-8 w-24 rounded-md border border-[#2A3548] bg-[#10141C] px-2 text-xs font-mono text-[#F4F6F8] placeholder-[#A5AFBD] tabular-nums"
              />
              <span className="text-xs text-[#A5AFBD]">–</span>
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max"
                aria-label="Maximum price in PKR"
                className="h-8 w-24 rounded-md border border-[#2A3548] bg-[#10141C] px-2 text-xs font-mono text-[#F4F6F8] placeholder-[#A5AFBD] tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#F4F6F8]">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="h-4 w-4 rounded border-[#2A3548] bg-[#10141C] accent-[#D7FF3F]"
              />
              <span>In stock only</span>
            </label>

            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A5AFBD] hover:text-[#27E0D0] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="mt-10 rounded-xl border border-[#263144] bg-[#1A2230] p-12 text-center">
          <p className="font-display text-lg font-semibold text-[#F4F6F8]">
            No equipment matched your current filters
          </p>
          <p className="mt-1 text-sm text-[#A5AFBD]">
            Try clearing your price range or searching for another equipment type.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#D7FF3F] px-5 py-2 text-sm font-semibold text-[#10141C] cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => {
            const category = categories.find((c) => c.category_id === product.category_id);
            const inStock = product.stock_quantity > 0;
            const isAdded = addedId === product.product_id;

            return (
              <article
                key={product.product_id}
                onClick={() => onSelectProduct(product)}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#263144] bg-[#1A2230] transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#3A4A63]"
              >
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-[#263144]">
                  <ProductVisual product={product} mode="photo" className="h-full w-full" />
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-2 text-xs text-[#A5AFBD]">
                    <span>{category?.category_name || 'Equipment'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{product.sku}</span>
                    {product.heavy_freight && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#27E0D0]">Heavy Freight</span>
                      </>
                    )}
                  </div>

                  <h2 className="mt-1.5 font-display text-lg font-semibold text-[#F4F6F8] transition-colors group-hover:text-[#27E0D0]">
                    {product.name}
                  </h2>

                  <p className="mt-1.5 line-clamp-2 text-sm text-[#A5AFBD]">
                    {product.short_description}
                  </p>

                  <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                    <div>
                      <p className="font-mono text-base font-semibold text-[#D7FF3F] tabular-nums">
                        {formatPKR(product.price_pkr)}
                      </p>
                      <p className="mt-0.5 text-xs text-[#A5AFBD]">
                        {inStock
                          ? product.stock_quantity <= 5
                            ? `Low Stock (${product.stock_quantity} left)`
                            : `In Stock (${product.stock_quantity})`
                          : 'Out of Stock'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={(e) => handleQuickAdd(e, product)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        !inStock
                          ? 'bg-[#263144] text-[#A5AFBD] cursor-not-allowed'
                          : isAdded
                          ? 'bg-[#27E0D0] text-[#10141C]'
                          : 'bg-[#D7FF3F] text-[#10141C] hover:bg-[#e5ff78]'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Added</span>
                        </>
                      ) : (
                        <span>{inStock ? 'Add to Cart' : 'Out of Stock'}</span>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
