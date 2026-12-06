import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type { Category, Product } from '../types';
import { formatPKR } from '../types';
import { ProductVisual } from './ProductVisual';

interface ProductDetailPageProps {
  product: Product;
  category?: Category;
  relatedProducts: Product[];
  onBackToShop: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
}

type GalleryTab = 'photo' | 'illustration' | 'blueprint';

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  category,
  relatedProducts,
  onBackToShop,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
}) => {
  const [galleryTab, setGalleryTab] = useState<GalleryTab>('photo');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const inStock = product.stock_quantity > 0;
  const maxQty = Math.max(1, product.stock_quantity);

  const handleQtyChange = (next: number) => {
    setQuantity(Math.min(maxQty, Math.max(1, next)));
  };

  const handleAdd = () => {
    if (!inStock) return;
    onAddToCart(product, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1600);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onBackToShop}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#A5AFBD] hover:text-[#27E0D0] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Catalogue</span>
      </button>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Sticky Image Gallery */}
        <div className="lg:col-span-7">
          <div className="lg:sticky lg:top-24">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#263144] bg-[#151B26]">
              <ProductVisual
                product={product}
                mode={galleryTab}
                className="h-full w-full"
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              {(
                [
                  { id: 'photo', label: 'Studio Photo' },
                  { id: 'illustration', label: 'Equipment Diagram' },
                  { id: 'blueprint', label: 'Spec Sheet' },
                ] as { id: GalleryTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGalleryTab(tab.id)}
                  className={`flex flex-col overflow-hidden rounded-lg border text-left transition-colors cursor-pointer ${
                    galleryTab === tab.id
                      ? 'border-[#27E0D0] bg-[#1A2230]'
                      : 'border-[#263144] bg-[#151B26] hover:border-[#3A4A63]'
                  }`}
                >
                  <div className="h-20 w-full overflow-hidden">
                    <ProductVisual product={product} mode={tab.id} className="h-full w-full" />
                  </div>
                  <span className="px-3 py-2 text-xs font-medium text-[#F4F6F8]">
                    {tab.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-6 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A5AFBD]">
              <span>{category?.category_name || 'Gym Equipment'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-bold text-[#F4F6F8] sm:text-3xl">
              {product.name}
            </h1>

            <p className="mt-3 font-mono text-2xl font-bold text-[#D7FF3F] tabular-nums">
              {formatPKR(product.price_pkr)}
            </p>

            {/* Stock indicator with explicit icon + text */}
            <div className="mt-3 flex items-center gap-2 text-sm">
              {inStock ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#27E0D0]" />
                  <span className="text-[#F4F6F8]">
                    In Stock — <span className="font-mono tabular-nums">{product.stock_quantity}</span>{' '}
                    unit(s) ready to dispatch
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-rose-400" />
                  <span className="text-rose-300">Currently out of stock</span>
                </>
              )}
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#A5AFBD]">
              {product.description}
            </p>

            {/* Quantity & Actions */}
            <div className="mt-6 border-t border-[#263144] pt-6">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-[#F4F6F8]">Quantity</span>
                <div className="inline-flex items-center rounded-lg border border-[#2A3548] bg-[#10141C]">
                  <button
                    type="button"
                    disabled={!inStock || quantity <= 1}
                    onClick={() => handleQtyChange(quantity - 1)}
                    aria-label="Decrease quantity"
                    className="flex h-10 w-10 items-center justify-center text-[#F4F6F8] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-semibold text-[#F4F6F8] tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={!inStock || quantity >= maxQty}
                    onClick={() => handleQtyChange(quantity + 1)}
                    aria-label="Increase quantity"
                    className="flex h-10 w-10 items-center justify-center text-[#F4F6F8] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={!inStock}
                  onClick={handleAdd}
                  className={`min-h-[46px] rounded-lg px-5 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                    !inStock
                      ? 'bg-[#263144] text-[#A5AFBD] cursor-not-allowed'
                      : addedFeedback
                      ? 'bg-[#27E0D0] text-[#10141C]'
                      : 'bg-[#D7FF3F] text-[#10141C] hover:bg-[#e5ff78]'
                  }`}
                >
                  {addedFeedback ? 'Added to Cart' : 'Add to Cart'}
                </button>

                <button
                  type="button"
                  disabled={!inStock}
                  onClick={() => onBuyNow(product, quantity)}
                  className="min-h-[46px] rounded-lg border border-[#27E0D0] bg-transparent px-5 py-3 text-sm font-semibold text-[#27E0D0] transition-colors hover:bg-[#27E0D0] hover:text-[#10141C] disabled:opacity-40 cursor-pointer"
                >
                  Proceed to Checkout
                </button>
              </div>
            </div>

            {/* Delivery & Warranty Notes */}
            <div className="mt-6 space-y-3 border-t border-[#263144] pt-5 text-xs text-[#A5AFBD]">
              <div className="flex items-start gap-2.5">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#27E0D0]" />
                <div>
                  <p className="font-medium text-[#F4F6F8]">
                    {product.heavy_freight
                      ? 'Heavy Equipment Freight Delivery'
                      : 'Standard Nationwide Courier'}
                  </p>
                  <p className="mt-0.5">
                    {product.specifications.freight_note ||
                      'Ships across Pakistan in 1–5 business days. Free shipping on parcel orders PKR 25,000+.'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#D7FF3F]" />
                <div>
                  <p className="font-medium text-[#F4F6F8]">Warranty Coverage</p>
                  <p className="mt-0.5">{product.warranty}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Technical Specifications Table */}
          <div className="mt-6 rounded-xl border border-[#263144] bg-[#1A2230] p-6">
            <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
              Technical Specifications
            </h2>
            <dl className="mt-4 divide-y divide-[#263144] text-sm">
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[#A5AFBD]">Weight / Rating</dt>
                <dd className="text-right font-mono text-xs text-[#F4F6F8]">
                  {product.specifications.weight}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[#A5AFBD]">Dimensions</dt>
                <dd className="text-right font-mono text-xs text-[#F4F6F8]">
                  {product.specifications.dimensions}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[#A5AFBD]">Construction</dt>
                <dd className="text-right text-xs text-[#F4F6F8]">
                  {product.specifications.material}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[#A5AFBD]">Intended Usage</dt>
                <dd className="text-right text-xs text-[#F4F6F8]">
                  {product.specifications.usage_tier}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Related Equipment */}
      {relatedProducts.length > 0 && (
        <section className="mt-14 border-t border-[#263144] pt-10">
          <h2 className="font-display text-xl font-bold text-[#F4F6F8]">
            Pair With Related Equipment
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedProducts.map((rel) => (
              <article
                key={rel.product_id}
                onClick={() => onSelectProduct(rel)}
                className="flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#263144] bg-[#1A2230] transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#27E0D0]/60"
              >
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-[#263144]">
                  <ProductVisual product={rel} mode="photo" className="h-full w-full" />
                </div>
                <div className="p-4">
                  <h3 className="font-display text-base font-semibold text-[#F4F6F8]">
                    {rel.name}
                  </h3>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#D7FF3F] tabular-nums">
                    {formatPKR(rel.price_pkr)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
