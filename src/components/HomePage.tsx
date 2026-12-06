import React, { useState } from 'react';
import { ArrowRight, Check, Headphones, Search, ShieldCheck, Truck } from 'lucide-react';
import type { Category, Product } from '../types';
import { formatPKR } from '../types';
import { ProductVisual } from './ProductVisual';

interface HomePageProps {
  categories: Category[];
  products: Product[];
  onNavigateShop: (opts?: { categoryId?: string; search?: string }) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity?: number) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  categories,
  products,
  onNavigateShop,
  onSelectProduct,
  onAddToCart,
}) => {
  const [heroSearch, setHeroSearch] = useState('');
  const [addedId, setAddedId] = useState<string | null>(null);

  const bestSellers = products.filter((p) => p.featured).slice(0, 6);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigateShop({ search: heroSearch.trim() });
  };

  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    onAddToCart(product, 1);
    setAddedId(product.product_id);
    window.setTimeout(() => setAddedId(null), 1100);
  };

  return (
    <div>
      {/* Section 1: Hero Banner + Trust Strip */}
      <section className="mx-auto max-w-[1280px] px-4 pt-8 pb-10 sm:px-6 lg:px-8 lg:pt-12">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="mb-3 text-xs font-medium tracking-wider text-[#27E0D0]">
              Pakistan Strength &amp; Conditioning Equipment
            </p>
            <h1
              className="font-display font-bold tracking-tight text-[#F4F6F8] leading-[1.08]"
              style={{
                fontSize: 'clamp(2.25rem, 4vw, 3.65rem)',
                textWrap: 'balance',
              }}
            >
              Built for heavy lifts across Pakistan.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#A5AFBD]">
              Commercial-grade machines, Olympic barbells, free weights, and cardio gear with
              transparent PKR pricing and reliable nationwide courier and freight delivery.
            </p>

            {/* Search bar */}
            <form onSubmit={handleHeroSearch} className="mt-6 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A5AFBD]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search barbells, racks, dumbbells, machines..."
                  aria-label="Search gym equipment"
                  className="h-12 w-full rounded-lg border border-[#2A3548] bg-[#1A2230] pr-4 pl-10 text-sm text-[#F4F6F8] placeholder-[#A5AFBD] focus:border-[#27E0D0] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#D7FF3F] px-6 text-sm font-semibold text-[#10141C] transition-colors hover:bg-[#e4ff75] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore Catalogue</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#A5AFBD]">
              <span>18 active equipment lines</span>
              <span aria-hidden="true">·</span>
              <span>Free parcel shipping over PKR 25,000</span>
              <span aria-hidden="true">·</span>
              <span>COD &amp; hosted card checkout</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-[#2A3548] bg-[#1A2230] lg:min-h-[420px]">
              <img
                src="/src/assets/images/hero_neonfit_gym_1796565497348.jpg"
                alt="NeonFit matte black power rack and loaded Olympic barbell inside a dark strength studio"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#10141C]/80 via-[#10141C]/15 to-transparent" />
              <div className="absolute right-5 bottom-5 left-5 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-[#27E0D0]">Featured Studio Setup</p>
                  <p className="font-display text-lg font-semibold text-[#F4F6F8]">
                    Power Rack + Olympic 20 kg Bar
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateShop({ categoryId: 'cat-benches' })}
                  className="rounded-md border border-[#2A3548] bg-[#10141C]/90 px-3.5 py-2 text-xs font-medium text-[#F4F6F8] hover:border-[#27E0D0] hover:text-[#27E0D0] whitespace-nowrap cursor-pointer"
                >
                  View Racks &amp; Benches
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width Trust Strip */}
        <div className="mt-8 grid grid-cols-1 gap-4 border-t border-b border-[#263144] py-6 md:grid-cols-3">
          <div className="flex items-start gap-3">
            <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#27E0D0]" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#F4F6F8]">
                Nationwide Pakistan Delivery
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#A5AFBD]">
                Courier parcel shipping &amp; dedicated heavy freight across Punjab, Sindh, KP, ICT,
                Balochistan, AJK &amp; GB.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#D7FF3F]" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#F4F6F8]">
                Secure Card &amp; COD Checkout
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#A5AFBD]">
                Tokenised hosted card checkout alongside Cash on Delivery where courier limits apply.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Headphones className="mt-0.5 h-5 w-5 shrink-0 text-[#27E0D0]" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#F4F6F8]">
                Equipment Warranty &amp; Support
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#A5AFBD]">
                Structural steel frame warranties, installation guidance, and responsive Pakistan
                support desk.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Categories */}
      <section className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F4F6F8]">
              Shop by Equipment Category
            </h2>
            <p className="mt-1 text-sm text-[#A5AFBD]">
              Five focused lines covering home gyms and commercial training floors.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateShop()}
            className="text-sm font-medium text-[#27E0D0] hover:underline whitespace-nowrap cursor-pointer"
          >
            View all {products.length} products
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {categories.map((cat) => {
            const count = products.filter((p) => p.category_id === cat.category_id).length;
            return (
              <button
                key={cat.category_id}
                type="button"
                onClick={() => onNavigateShop({ categoryId: cat.category_id })}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#263144] bg-[#1A2230] text-left transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#27E0D0]/60 cursor-pointer"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#151B26]">
                  <img
                    src={cat.image_url}
                    alt={cat.category_name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <h3 className="font-display text-base font-semibold text-[#F4F6F8]">
                    {cat.category_name}
                  </h3>
                  <p className="mt-1 text-xs text-[#A5AFBD] tabular-nums">
                    {count} {count === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Best Sellers */}
      <section className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F4F6F8]">
              Best Sellers
            </h2>
            <p className="mt-1 text-sm text-[#A5AFBD]">
              Most ordered barbells, benches, racks, and strength stations across Pakistan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateShop()}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#27E0D0] hover:underline whitespace-nowrap cursor-pointer"
          >
            <span>Browse full catalogue</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {bestSellers.map((product) => {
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
                  </div>

                  <h3 className="mt-1.5 font-display text-lg font-semibold text-[#F4F6F8] group-hover:text-[#27E0D0] transition-colors">
                    {product.name}
                  </h3>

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
                            : 'In Stock'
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
                        <span>{inStock ? 'Add to Cart' : 'Unavailable'}</span>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 4: Promotional / Heavy Freight Strip */}
      <section className="mx-auto max-w-[1280px] px-4 pt-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-[#263144] bg-[#1A2230] p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#27E0D0]">
              Commercial &amp; Home-Gym Logistics
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#F4F6F8]">
              Transparent PKR delivery quotes before you pay
            </h2>
            <p className="mt-1.5 text-sm text-[#A5AFBD]">
              Standard parcels over PKR 25,000 ship free to major cities. Heavy machines ship on
              dedicated freight pallets with clear delivery windows and installation notes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateShop()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#27E0D0] px-5 py-2.5 text-sm font-semibold text-[#27E0D0] transition-colors hover:bg-[#27E0D0] hover:text-[#10141C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Shop All Equipment</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
};
