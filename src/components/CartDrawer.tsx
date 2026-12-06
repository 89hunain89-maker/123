import React, { useMemo } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import type { CartItem, Product } from '../types';
import { formatPKR } from '../types';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  products: Product[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onGoToShop: () => void;
  onGoToCheckout: () => void;
}

const FREE_PARCEL_THRESHOLD = 25000;

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  items,
  products,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onGoToShop,
  onGoToCheckout,
}) => {
  const resolvedItems = useMemo(() => {
    return items
      .map((item) => {
        const product = products.find((p) => p.product_id === item.product_id);
        return product ? { ...item, product } : null;
      })
      .filter((x): x is { product_id: string; quantity: number; product: Product } => x !== null);
  }, [items, products]);

  const subtotal = useMemo(
    () => resolvedItems.reduce((sum, item) => sum + item.product.price_pkr * item.quantity, 0),
    [resolvedItems]
  );

  const hasHeavyFreight = resolvedItems.some((item) => item.product.heavy_freight);
  const estimatedDelivery = useMemo(() => {
    if (resolvedItems.length === 0) return 0;
    if (hasHeavyFreight) return 3500;
    return subtotal >= FREE_PARCEL_THRESHOLD ? 0 : 600;
  }, [resolvedItems.length, hasHeavyFreight, subtotal]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#263144] bg-[#10141C]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#263144] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#D7FF3F]" />
            <h2 className="font-display text-lg font-bold text-[#F4F6F8]">
              Your Cart
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#263144] bg-[#1A2230] text-[#F4F6F8] hover:border-[#27E0D0] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {resolvedItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-12 w-12 text-[#A5AFBD]" strokeWidth={1.4} />
              <p className="mt-4 font-display text-lg font-semibold text-[#F4F6F8]">
                Your cart is empty
              </p>
              <p className="mt-1 max-w-xs text-sm text-[#A5AFBD]">
                Explore strength machines, Olympic bars, benches, and conditioning gear.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToShop();
                }}
                className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D7FF3F] px-5 py-2.5 text-sm font-semibold text-[#10141C] cursor-pointer"
              >
                <span>Browse Equipment</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#263144]">
              {resolvedItems.map(({ product, quantity }) => (
                <li key={product.product_id} className="flex gap-4 py-4">
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-[#263144]">
                    <ProductVisual product={product} mode="photo" className="h-full w-full" />
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-[#F4F6F8]">
                          {product.name}
                        </h3>
                        <p className="mt-0.5 font-mono text-xs text-[#D7FF3F] tabular-nums">
                          {formatPKR(product.price_pkr)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.product_id)}
                        aria-label={`Remove ${product.name}`}
                        className="rounded p-1 text-[#A5AFBD] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-md border border-[#2A3548] bg-[#1A2230]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.product_id, quantity - 1)}
                          aria-label={`Decrease quantity for ${product.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#F4F6F8] cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs font-semibold text-[#F4F6F8] tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          disabled={quantity >= product.stock_quantity}
                          onClick={() => onUpdateQuantity(product.product_id, quantity + 1)}
                          aria-label={`Increase quantity for ${product.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#F4F6F8] disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="font-mono text-xs font-semibold text-[#F4F6F8] tabular-nums">
                        {formatPKR(product.price_pkr * quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Summary & Checkout Action */}
        {resolvedItems.length > 0 && (
          <div className="border-t border-[#263144] bg-[#1A2230] p-5">
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-[#2A3548] bg-[#10141C] p-3 text-xs text-[#A5AFBD]">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#27E0D0]" />
              <span>
                {hasHeavyFreight
                  ? 'Cart includes heavy equipment. Exact freight rate is calculated by city at checkout.'
                  : subtotal >= FREE_PARCEL_THRESHOLD
                  ? 'Qualified for Free Standard Nationwide Shipping across major Pakistan zones.'
                  : `Add ${formatPKR(FREE_PARCEL_THRESHOLD - subtotal)} more for free standard parcel shipping.`}
              </span>
            </div>

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#A5AFBD]">Subtotal</dt>
                <dd className="font-mono font-medium text-[#F4F6F8] tabular-nums">
                  {formatPKR(subtotal)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#A5AFBD]">Estimated Delivery</dt>
                <dd className="font-mono font-medium text-[#F4F6F8] tabular-nums">
                  {estimatedDelivery === 0 ? 'Free' : `From ${formatPKR(estimatedDelivery)}`}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#263144] pt-2 text-base font-semibold">
                <dt className="text-[#F4F6F8]">Estimated Total</dt>
                <dd className="font-mono text-[#D7FF3F] tabular-nums">
                  {formatPKR(subtotal + estimatedDelivery)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToCheckout();
              }}
              className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#D7FF3F] px-5 py-3 text-sm font-semibold text-[#10141C] transition-colors hover:bg-[#e5ff78] cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
