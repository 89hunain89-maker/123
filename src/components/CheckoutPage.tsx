import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import type {
  CartItem,
  DeliveryQuoteResponse,
  Order,
  PaymentMethod,
  Product,
  ProvinceCode,
} from '../types';
import { calculatePakistanDeliveryQuote } from '../data/pakistanDelivery';
import { PAKISTAN_PROVINCES, formatPKR } from '../types';
import { ProductVisual } from './ProductVisual';

interface CheckoutPageProps {
  items: CartItem[];
  products: Product[];
  onBackToShop: () => void;
  onOrderConfirmed: (order: Order) => void;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  items,
  products,
  onBackToShop,
  onOrderConfirmed,
}) => {
  const resolvedItems = useMemo(() => {
    return items
      .map((item) => {
        const product = products.find((p) => p.product_id === item.product_id);
        return product ? { ...item, product } : null;
      })
      .filter((x): x is { product_id: string; quantity: number; product: Product } => x !== null);
  }, [items, products]);

  // Customer form
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');

  // Pakistan address form
  const [province, setProvince] = useState<ProvinceCode>('PB');
  const [cityChoice, setCityChoice] = useState('Lahore');
  const [customCity, setCustomCity] = useState('');
  const [area, setArea] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');

  // Delivery & Payment state
  const [quote, setQuote] = useState<DeliveryQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Hosted payment gateway session state
  const [gatewaySession, setGatewaySession] = useState<{
    sessionId: string;
    order: Order;
  } | null>(null);
  const [gatewayBusy, setGatewayBusy] = useState(false);
  const [gatewayError, setGatewayError] = useState<string | null>(null);

  // Hosted form isolated state (raw card credentials stay purely local inside gateway UI and are never sent to NeonFit API)
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  const provinceConfig = useMemo(
    () => PAKISTAN_PROVINCES.find((p) => p.code === province) || PAKISTAN_PROVINCES[0],
    [province]
  );

  const effectiveCity = cityChoice === '__OTHER__' ? customCity.trim() : cityChoice;

  // Reset city choice when province changes
  useEffect(() => {
    const prov = PAKISTAN_PROVINCES.find((p) => p.code === province);
    if (prov && prov.cities.length > 0) {
      setCityChoice(prov.cities[0]);
      setCustomCity('');
    }
  }, [province]);

  // Fetch live delivery quote from backend
  useEffect(() => {
    if (resolvedItems.length === 0) {
      setQuote(null);
      return;
    }

    let cancelled = false;
    setQuoteLoading(true);

    fetch('/api/delivery/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        province,
        city: effectiveCity || provinceConfig.cities[0],
        items: resolvedItems.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
      }),
    })
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) {
          throw new Error('Non-JSON quote response');
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to calculate delivery.');
        return data.quote as DeliveryQuoteResponse;
      })
      .then((q) => {
        if (cancelled) return;
        setQuote(q);
        if (!q.cod_available && paymentMethod === 'COD') {
          setPaymentMethod('CARD_GATEWAY');
        }
      })
      .catch(() => {
        if (cancelled) return;
        const fallbackQuote = calculatePakistanDeliveryQuote({
          province,
          city: effectiveCity || provinceConfig.cities[0],
          lineItems: resolvedItems.map((i) => ({ product: i.product, quantity: i.quantity })),
        });
        setQuote(fallbackQuote);
        if (!fallbackQuote.cod_available && paymentMethod === 'COD') {
          setPaymentMethod('CARD_GATEWAY');
        }
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [province, effectiveCity, resolvedItems, provinceConfig.cities, paymentMethod]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (resolvedItems.length === 0) {
      setFormError('Your cart is empty.');
      return;
    }

    if (!effectiveCity || effectiveCity.length < 2) {
      setFormError('Please select or enter a delivery city in Pakistan.');
      return;
    }

    if (quote && !quote.serviceable) {
      setFormError(quote.error_message || 'Delivery is not available for the selected address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: {
            full_name: fullName,
            mobile,
            email: email || undefined,
          },
          address: {
            province,
            city: effectiveCity,
            area,
            street_address: streetAddress,
            postal_code: postalCode || undefined,
            delivery_notes: deliveryNotes || undefined,
          },
          items: resolvedItems.map((i) => ({
            product_id: i.product_id,
            quantity: i.quantity,
          })),
          payment_method: paymentMethod,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Please review your checkout details.');
        return;
      }

      if (
        data.requires_gateway &&
        data.gateway_mode === 'payfast_redirect' &&
        data.redirect_url &&
        data.form_fields &&
        typeof data.form_fields === 'object'
      ) {
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = String(data.redirect_url);
        for (const [k, v] of Object.entries(data.form_fields as Record<string, string>)) {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = k;
          input.value = String(v);
          form.appendChild(input);
        }
        document.body.appendChild(form);
        form.submit();
        return;
      }

      if (data.requires_gateway && data.gateway_session_id) {
        setCardHolder(fullName);
        setGatewayError(null);
        setGatewaySession({
          sessionId: data.gateway_session_id,
          order: data.order as Order,
        });
      } else if (data.order) {
        onOrderConfirmed(data.order as Order);
      }
    } catch {
      setFormError('Network error while submitting order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const detectCardBrand = (num: string): 'Visa' | 'Mastercard' | 'PayPak' | 'UnionPay' => {
    const digits = num.replace(/\D/g, '');
    if (digits.startsWith('4')) return 'Visa';
    if (digits.startsWith('5') || digits.startsWith('2')) return 'Mastercard';
    if (digits.startsWith('62')) return 'UnionPay';
    return 'PayPak';
  };

  const handleGatewayOutcome = async (outcome: 'AUTHORIZED' | 'DECLINED' | 'CANCELLED') => {
    if (!gatewaySession) return;
    setGatewayError(null);

    const digits = cardNumber.replace(/\D/g, '');
    if (outcome === 'AUTHORIZED') {
      if (!cardHolder.trim() || digits.length < 12 || !/^\d{2}\/\d{2}$/.test(cardExpiry.trim()) || cardCvc.trim().length < 3) {
        setGatewayError('Please enter valid cardholder name, card number (min 12 digits), MM/YY expiry, and 3-4 digit CVC in the hosted form.');
        return;
      }
    }

    const last4 = digits.length >= 4 ? digits.slice(-4) : '4242';
    const brand = detectCardBrand(digits);

    setGatewayBusy(true);
    try {
      const res = await fetch('/api/payments/gateway-complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gateway_session_id: gatewaySession.sessionId,
          outcome,
          card_last4: outcome === 'CANCELLED' ? undefined : last4,
          card_brand: outcome === 'CANCELLED' ? undefined : brand,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.order) {
        setGatewaySession(null);
        onOrderConfirmed(data.order as Order);
        return;
      }

      // Declined or Cancelled: NEVER mark order as paid or clear cart
      setGatewaySession(null);
      setFormError(
        data.error ||
          'Payment was not completed. Your order was not charged or confirmed.'
      );
    } catch {
      setGatewayError('Gateway communication error. Please retry.');
    } finally {
      setGatewayBusy(false);
    }
  };

  if (resolvedItems.length === 0) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-[#F4F6F8]">
          Your checkout cart is empty
        </h1>
        <p className="mt-2 text-sm text-[#A5AFBD]">
          Add gym equipment from the catalogue before checking out.
        </p>
        <button
          type="button"
          onClick={onBackToShop}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D7FF3F] px-6 py-2.5 text-sm font-semibold text-[#10141C] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to Shop</span>
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onBackToShop}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#A5AFBD] hover:text-[#27E0D0] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Continue Shopping</span>
      </button>

      <h1 className="font-display text-3xl font-bold text-[#F4F6F8]">
        Pakistan Checkout
      </h1>
      <p className="mt-1 text-sm text-[#A5AFBD]">
        Enter your contact information and Pakistan delivery address to verify courier serviceability and charges.
      </p>

      {formError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/35 p-4 text-sm text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div>
            <p className="font-semibold text-rose-100">Checkout Notice</p>
            <p className="mt-0.5">{formError}</p>
          </div>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Customer, Address, Payment */}
        <div className="space-y-6 lg:col-span-7">
          {/* Step 1: Customer Details */}
          <section className="rounded-xl border border-[#263144] bg-[#1A2230] p-6">
            <h2 className="font-display text-lg font-semibold text-[#F4F6F8]">
              01. Customer Information
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="chk-name" className="block text-xs font-medium text-[#A5AFBD]">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Hamza Tariq"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3.5 text-sm text-[#F4F6F8] placeholder-[#A5AFBD]/60 focus:border-[#27E0D0] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="chk-mobile" className="block text-xs font-medium text-[#A5AFBD]">
                  Mobile Number (Pakistan) *
                </label>
                <input
                  id="chk-mobile"
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="0300-1234567"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3.5 text-sm font-mono text-[#F4F6F8] placeholder-[#A5AFBD]/60 focus:border-[#27E0D0] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="chk-email" className="block text-xs font-medium text-[#A5AFBD]">
                  Email Address (Optional for receipt)
                </label>
                <input
                  id="chk-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3.5 text-sm text-[#F4F6F8] placeholder-[#A5AFBD]/60 focus:border-[#27E0D0] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Step 2: Pakistan Delivery Address */}
          <section className="rounded-xl border border-[#263144] bg-[#1A2230] p-6">
            <h2 className="font-display text-lg font-semibold text-[#F4F6F8]">
              02. Pakistan Delivery Address
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="chk-province" className="block text-xs font-medium text-[#A5AFBD]">
                  Province / Territory *
                </label>
                <select
                  id="chk-province"
                  value={province}
                  onChange={(e) => setProvince(e.target.value as ProvinceCode)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                >
                  {PAKISTAN_PROVINCES.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="chk-city" className="block text-xs font-medium text-[#A5AFBD]">
                  City *
                </label>
                <select
                  id="chk-city"
                  value={cityChoice}
                  onChange={(e) => setCityChoice(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                >
                  {provinceConfig.cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="__OTHER__">Other city / town</option>
                </select>
              </div>

              {cityChoice === '__OTHER__' && (
                <div className="sm:col-span-2">
                  <label htmlFor="chk-custom-city" className="block text-xs font-medium text-[#A5AFBD]">
                    Specify City / Town *
                  </label>
                  <input
                    id="chk-custom-city"
                    type="text"
                    required
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    placeholder="Enter city name"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3.5 text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="chk-area" className="block text-xs font-medium text-[#A5AFBD]">
                  Area / Sector / Phase *
                </label>
                <input
                  id="chk-area"
                  type="text"
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. DHA Phase 6 / F-7/2 / Gulberg III"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3.5 text-sm text-[#F4F6F8] placeholder-[#A5AFBD]/60 focus:border-[#27E0D0] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="chk-postal" className="block text-xs font-medium text-[#A5AFBD]">
                  Postal Code (Optional)
                </label>
                <input
                  id="chk-postal"
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="e.g. 54000"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3.5 text-sm font-mono text-[#F4F6F8] placeholder-[#A5AFBD]/60 focus:border-[#27E0D0] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="chk-street" className="block text-xs font-medium text-[#A5AFBD]">
                  Complete Street Address *
                </label>
                <input
                  id="chk-street"
                  type="text"
                  required
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  placeholder="House / Flat No., Street, Block, Landmark"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3.5 text-sm text-[#F4F6F8] placeholder-[#A5AFBD]/60 focus:border-[#27E0D0] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="chk-notes" className="block text-xs font-medium text-[#A5AFBD]">
                  Delivery Instructions (Optional)
                </label>
                <textarea
                  id="chk-notes"
                  rows={2}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Call before arrival, basement gym access, gate instructions..."
                  className="mt-1.5 w-full rounded-lg border border-[#2A3548] bg-[#10141C] p-3 text-sm text-[#F4F6F8] placeholder-[#A5AFBD]/60 focus:border-[#27E0D0] focus:outline-none"
                />
              </div>
            </div>

            {/* Delivery Serviceability Quote Box */}
            <div className="mt-5 rounded-lg border border-[#2A3548] bg-[#10141C] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F6F8]">
                  <Truck className="h-4 w-4 text-[#27E0D0]" />
                  <span>Courier Serviceability &amp; Delivery Estimate</span>
                </div>
                {quoteLoading && (
                  <span className="text-xs text-[#A5AFBD]">Calculating...</span>
                )}
              </div>

              {quote && (
                <div className="mt-3 space-y-2 text-xs">
                  {quote.serviceable ? (
                    <>
                      <div className="flex items-center gap-2 text-[#27E0D0]">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          Serviceable via {quote.courier_name} ({quote.tier_label})
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-1 text-[#A5AFBD]">
                        <div>
                          <span className="block">Estimated Window</span>
                          <span className="font-medium text-[#F4F6F8]">{quote.estimated_window}</span>
                        </div>
                        <div>
                          <span className="block">Delivery Charge</span>
                          <span className="font-mono font-semibold text-[#D7FF3F] tabular-nums">
                            {quote.delivery_fee_pkr === 0
                              ? 'PKR 0 (Free Shipping)'
                              : formatPKR(quote.delivery_fee_pkr)}
                          </span>
                        </div>
                      </div>
                      {quote.freight_note && (
                        <p className="border-t border-[#263144] pt-2 text-[#A5AFBD]">
                          {quote.freight_note}
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="flex items-start gap-2 text-rose-300">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      <span>{quote.error_message}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Step 3: Payment Method */}
          <section className="rounded-xl border border-[#263144] bg-[#1A2230] p-6">
            <h2 className="font-display text-lg font-semibold text-[#F4F6F8]">
              03. Payment Method
            </h2>
            <div className="mt-4 space-y-3">
              {/* Cash on Delivery */}
              <label
                className={`flex cursor-pointer items-start gap-3.5 rounded-lg border p-4 transition-colors ${
                  !quote?.cod_available
                    ? 'cursor-not-allowed border-[#263144] bg-[#151B26] opacity-60'
                    : paymentMethod === 'COD'
                    ? 'border-[#D7FF3F] bg-[#10141C]'
                    : 'border-[#2A3548] bg-[#10141C] hover:border-[#3A4A63]'
                }`}
              >
                <input
                  type="radio"
                  name="payment_method"
                  value="COD"
                  disabled={!quote?.cod_available}
                  checked={paymentMethod === 'COD'}
                  onChange={() => setPaymentMethod('COD')}
                  className="mt-1 h-4 w-4 accent-[#D7FF3F]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F6F8]">
                      <Banknote className="h-4 w-4 text-[#D7FF3F]" />
                      Cash on Delivery (COD)
                    </span>
                    <span className="text-xs text-[#A5AFBD]">
                      {quote?.cod_available ? 'Available' : 'Unavailable'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#A5AFBD]">
                    {quote?.cod_available
                      ? 'Pay the courier in cash in PKR upon delivery at your doorstep.'
                      : quote?.cod_restriction_reason ||
                        'COD is not enabled for this delivery zone or equipment weight.'}
                  </p>
                </div>
              </label>

              {/* Online Card Payment */}
              <label
                className={`flex cursor-pointer items-start gap-3.5 rounded-lg border p-4 transition-colors ${
                  paymentMethod === 'CARD_GATEWAY'
                    ? 'border-[#27E0D0] bg-[#10141C]'
                    : 'border-[#2A3548] bg-[#10141C] hover:border-[#3A4A63]'
                }`}
              >
                <input
                  type="radio"
                  name="payment_method"
                  value="CARD_GATEWAY"
                  checked={paymentMethod === 'CARD_GATEWAY'}
                  onChange={() => setPaymentMethod('CARD_GATEWAY')}
                  className="mt-1 h-4 w-4 accent-[#27E0D0]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F6F8]">
                      <CreditCard className="h-4 w-4 text-[#27E0D0]" />
                      Online Card Payment (Hosted Gateway)
                    </span>
                    <span className="text-xs text-[#27E0D0]">Visa · Mastercard · PayPak</span>
                  </div>
                  <p className="mt-1 text-xs text-[#A5AFBD]">
                    Processed via PCI DSS-compliant hosted checkout. NeonFit never stores card
                    numbers, CVV, or PINs on its servers.
                  </p>
                </div>
              </label>
            </div>
          </section>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-6 lg:sticky lg:top-24">
            <h2 className="font-display text-lg font-semibold text-[#F4F6F8]">
              Order Summary
            </h2>

            <ul className="mt-4 divide-y divide-[#263144]">
              {resolvedItems.map(({ product, quantity }) => (
                <li key={product.product_id} className="flex items-center gap-3.5 py-3">
                  <div className="h-14 w-16 shrink-0 overflow-hidden rounded-md border border-[#263144]">
                    <ProductVisual product={product} mode="photo" className="h-full w-full" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-medium text-[#F4F6F8]">{product.name}</p>
                    <p className="text-xs text-[#A5AFBD] tabular-nums">
                      Qty {quantity} × {formatPKR(product.price_pkr)}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#F4F6F8] tabular-nums">
                    {formatPKR(product.price_pkr * quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2.5 border-t border-[#263144] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#A5AFBD]">Items Subtotal</dt>
                <dd className="font-mono text-[#F4F6F8] tabular-nums">
                  {formatPKR(
                    quote?.subtotal_pkr ??
                      resolvedItems.reduce((s, i) => s + i.product.price_pkr * i.quantity, 0)
                  )}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#A5AFBD]">Delivery Charge</dt>
                <dd className="font-mono text-[#F4F6F8] tabular-nums">
                  {quote
                    ? quote.delivery_fee_pkr === 0
                      ? 'Free'
                      : formatPKR(quote.delivery_fee_pkr)
                    : 'Calculating...'}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#263144] pt-3 text-base font-bold">
                <dt className="text-[#F4F6F8]">Total Payable</dt>
                <dd className="font-mono text-[#D7FF3F] tabular-nums">
                  {quote
                    ? formatPKR(quote.total_pkr)
                    : formatPKR(
                        resolvedItems.reduce((s, i) => s + i.product.price_pkr * i.quantity, 0)
                      )}
                </dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting || quoteLoading || (quote !== null && !quote.serviceable)}
              className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#D7FF3F] px-6 py-3 text-sm font-semibold text-[#10141C] transition-colors hover:bg-[#e5ff78] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Processing Order...'
                  : paymentMethod === 'CARD_GATEWAY'
                  ? 'Continue to Secure Card Payment'
                  : 'Place COD Order'}
              </span>
            </button>

            <p className="mt-3 text-center text-xs text-[#A5AFBD]">
              By placing this order you agree to NeonFit&apos;s shipping and returns terms.
            </p>
          </div>
        </div>
      </form>

      {/* Secure Hosted Payment Gateway Modal */}
      {gatewaySession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Hosted Card Payment Gateway"
        >
          <div className="w-full max-w-md rounded-xl border border-[#2A3548] bg-[#1A2230] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#263144] pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#27E0D0]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>PayFast PK Hosted Checkout</span>
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-[#F4F6F8]">
                  Complete Card Payment
                </h3>
                <p className="mt-0.5 text-xs text-[#A5AFBD]">
                  Order {gatewaySession.order.order_reference} ·{' '}
                  <span className="font-mono text-[#D7FF3F] tabular-nums">
                    {formatPKR(gatewaySession.order.total_pkr)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                disabled={gatewayBusy}
                onClick={() => handleGatewayOutcome('CANCELLED')}
                aria-label="Cancel payment"
                className="rounded-md p-1.5 text-[#A5AFBD] hover:text-[#F4F6F8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {gatewayError && (
              <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-950/35 p-3 text-xs text-rose-200">
                {gatewayError}
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="gw-holder" className="block text-xs font-medium text-[#A5AFBD]">
                  Name on Card
                </label>
                <input
                  id="gw-holder"
                  type="text"
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  placeholder="HAMZA TARIQ"
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="gw-number" className="block text-xs font-medium text-[#A5AFBD]">
                  Card Number (Tokenised locally in gateway)
                </label>
                <input
                  id="gw-number"
                  type="text"
                  inputMode="numeric"
                  maxLength={19}
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="4242 4242 4242 4242"
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 font-mono text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="gw-exp" className="block text-xs font-medium text-[#A5AFBD]">
                    Expiry (MM/YY)
                  </label>
                  <input
                    id="gw-exp"
                    type="text"
                    maxLength={5}
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    placeholder="08/29"
                    className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 font-mono text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="gw-cvc" className="block text-xs font-medium text-[#A5AFBD]">
                    CVC / CVV
                  </label>
                  <input
                    id="gw-cvc"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value)}
                    placeholder="123"
                    className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 font-mono text-sm text-[#F4F6F8] focus:border-[#27E0D0] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-[#A5AFBD]">
              Only the gateway transaction reference and payment status are returned to NeonFit. Raw
              card details are never transmitted to or saved in NeonFit&apos;s database.
            </p>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={gatewayBusy}
                onClick={() => handleGatewayOutcome('AUTHORIZED')}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#D7FF3F] px-4 py-2.5 text-sm font-semibold text-[#10141C] hover:bg-[#e5ff78] disabled:opacity-50 cursor-pointer"
              >
                <Lock className="h-4 w-4" />
                <span>
                  {gatewayBusy
                    ? 'Verifying...'
                    : `Pay ${formatPKR(gatewaySession.order.total_pkr)}`}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={gatewayBusy}
                  onClick={() => handleGatewayOutcome('DECLINED')}
                  className="min-h-[40px] rounded-lg border border-[#2A3548] bg-[#10141C] px-3 py-2 text-xs font-medium text-[#A5AFBD] hover:border-rose-400/60 hover:text-rose-300 cursor-pointer"
                >
                  Simulate Decline
                </button>
                <button
                  type="button"
                  disabled={gatewayBusy}
                  onClick={() => handleGatewayOutcome('CANCELLED')}
                  className="min-h-[40px] rounded-lg border border-[#2A3548] bg-[#10141C] px-3 py-2 text-xs font-medium text-[#A5AFBD] hover:border-[#27E0D0] hover:text-[#F4F6F8] cursor-pointer"
                >
                  Cancel Payment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
