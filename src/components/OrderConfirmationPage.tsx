import React from 'react';
import { ArrowRight, CheckCircle2, MapPin, PackageCheck, Receipt } from 'lucide-react';
import type { Order } from '../types';
import { PAKISTAN_PROVINCES, formatPKR } from '../types';

interface OrderConfirmationPageProps {
  order: Order;
  onContinueShopping: () => void;
  onViewShippingPolicy: () => void;
}

export const OrderConfirmationPage: React.FC<OrderConfirmationPageProps> = ({
  order,
  onContinueShopping,
  onViewShippingPolicy,
}) => {
  const provinceName =
    PAKISTAN_PROVINCES.find((p) => p.code === order.address.province)?.name ||
    order.address.province;

  return (
    <div className="mx-auto max-w-[920px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#263144] pb-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-[#D7FF3F]" />
            <div>
              <p className="text-xs font-medium text-[#27E0D0]">
                Order Confirmed
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold text-[#F4F6F8] sm:text-3xl">
                Thank you, {order.customer.full_name}
              </h1>
              <p className="mt-1 text-sm text-[#A5AFBD]">
                Order Reference:{' '}
                <span className="font-mono font-semibold text-[#F4F6F8]">
                  {order.order_reference}
                </span>
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs text-[#A5AFBD]">Order Status</p>
            <p className="font-display text-base font-semibold text-[#D7FF3F]">
              {order.order_status}
            </p>
            <p className="mt-0.5 text-xs text-[#A5AFBD]">
              Payment: <span className="text-[#F4F6F8]">{order.payment.payment_status}</span>
            </p>
          </div>
        </div>

        {/* Address & Payment Summary */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-[#263144] bg-[#10141C] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F6F8]">
              <MapPin className="h-4 w-4 text-[#27E0D0]" />
              <span>Delivery Address</span>
            </div>
            <div className="mt-3 space-y-1 text-sm text-[#A5AFBD]">
              <p className="font-medium text-[#F4F6F8]">{order.customer.full_name}</p>
              <p className="font-mono text-xs">{order.customer.mobile}</p>
              <p>{order.address.street_address}</p>
              <p>
                {order.address.area}, {order.address.city}
              </p>
              <p>
                {provinceName}
                {order.address.postal_code ? ` · ${order.address.postal_code}` : ''}
              </p>
              {order.address.delivery_notes && (
                <p className="pt-1 text-xs text-[#A5AFBD]">Note: {order.address.delivery_notes}</p>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[#263144] bg-[#10141C] p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F6F8]">
              <Receipt className="h-4 w-4 text-[#D7FF3F]" />
              <span>Payment &amp; Dispatch Details</span>
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#A5AFBD]">Method</dt>
                <dd className="text-right font-medium text-[#F4F6F8]">
                  {order.payment.provider}
                  {order.payment.card_brand && order.payment.card_last4
                    ? ` (${order.payment.card_brand} •••• ${order.payment.card_last4})`
                    : ''}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#A5AFBD]">Transaction Ref</dt>
                <dd className="font-mono text-[#F4F6F8]">{order.payment.transaction_reference}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#A5AFBD]">Courier</dt>
                <dd className="text-right text-[#F4F6F8]">{order.courier_name}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#A5AFBD]">Estimated Window</dt>
                <dd className="text-right text-[#27E0D0]">{order.delivery_estimate}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Purchased Items */}
        <div className="mt-6">
          <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
            Purchased Items
          </h2>
          <div className="mt-3 overflow-x-auto rounded-lg border border-[#263144] bg-[#10141C]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#263144] text-xs text-[#A5AFBD]">
                <tr>
                  <th className="px-4 py-3 font-medium">Equipment</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 text-right font-medium">Qty</th>
                  <th className="px-4 py-3 text-right font-medium">Unit Price</th>
                  <th className="px-4 py-3 text-right font-medium">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263144]">
                {order.items.map((item) => (
                  <tr key={item.order_item_id}>
                    <td className="px-4 py-3 font-medium text-[#F4F6F8]">{item.product_name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#A5AFBD]">{item.sku}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#F4F6F8]">
                      {item.quantity}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#A5AFBD]">
                      {formatPKR(item.unit_price_pkr)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#F4F6F8]">
                      {formatPKR(item.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <dl className="mt-4 ml-auto max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#A5AFBD]">Subtotal</dt>
              <dd className="font-mono tabular-nums text-[#F4F6F8]">
                {formatPKR(order.subtotal_pkr)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#A5AFBD]">Delivery Charge</dt>
              <dd className="font-mono tabular-nums text-[#F4F6F8]">
                {order.delivery_fee_pkr === 0 ? 'Free' : formatPKR(order.delivery_fee_pkr)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-[#263144] pt-2 text-base font-bold">
              <dt className="text-[#F4F6F8]">
                {order.payment.payment_status === 'Paid' ? 'Total Paid' : 'Total Due on Delivery'}
              </dt>
              <dd className="font-mono tabular-nums text-[#D7FF3F]">
                {formatPKR(order.total_pkr)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Next Steps */}
        <div className="mt-6 flex items-start gap-3 rounded-lg border border-[#263144] bg-[#10141C] p-4 text-xs text-[#A5AFBD]">
          <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#27E0D0]" />
          <div>
            <p className="font-semibold text-[#F4F6F8]">What happens next?</p>
            <p className="mt-1 leading-relaxed">
              Our dispatch team in Pakistan inspects and packs your equipment, then shares your
              courier tracking number via SMS/call on <span className="font-mono">{order.customer.mobile}</span>.
              {order.freight_note ? ` ${order.freight_note}` : ''}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onViewShippingPolicy}
            className="text-sm font-medium text-[#27E0D0] hover:underline cursor-pointer"
          >
            Review Shipping &amp; Delivery Terms
          </button>

          <button
            type="button"
            onClick={onContinueShopping}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D7FF3F] px-6 py-2.5 text-sm font-semibold text-[#10141C] hover:bg-[#e5ff78] cursor-pointer"
          >
            <span>Continue Shopping</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
