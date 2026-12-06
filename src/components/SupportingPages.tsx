import React, { useState } from 'react';
import { CheckCircle2, Search, Truck } from 'lucide-react';
import type { Order } from '../types';
import { formatPKR } from '../types';
import type { AppView } from './Header';

interface SupportingPageProps {
  view: 'about' | 'contact' | 'shipping' | 'returns' | 'privacy' | 'terms';
  onNavigate: (view: AppView) => void;
  onOrderFound: (order: Order) => void;
}

export const SupportingPage: React.FC<SupportingPageProps> = ({
  view,
  onNavigate,
  onOrderFound,
}) => {
  // Contact form state
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Product & Spec Inquiry');
  const [message, setMessage] = useState('');
  const [submitState, setSubmitState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [submitError, setSubmitError] = useState('');

  // Order lookup state
  const [lookupRef, setLookupRef] = useState('');
  const [lookupError, setLookupError] = useState('');

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitState('sending');
    setSubmitError('');
    try {
      const res = await fetch('/api/support/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, mobile, email, topic, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitState('error');
        setSubmitError(data.error || 'Could not send inquiry.');
        return;
      }
      setSubmitState('sent');
      setName('');
      setMobile('');
      setEmail('');
      setMessage('');
    } catch {
      setSubmitState('error');
      setSubmitError('Network error while submitting inquiry.');
    }
  };

  const handleLookupOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    if (!lookupRef.trim()) return;
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(lookupRef.trim())}`);
      const data = await res.json();
      if (!res.ok || !data.order) {
        setLookupError(data.error || 'Order reference not found.');
        return;
      }
      onOrderFound(data.order as Order);
    } catch {
      setLookupError('Unable to look up order right now.');
    }
  };

  if (view === 'about') {
    return (
      <div className="mx-auto max-w-[960px] px-4 py-12 sm:px-6">
        <p className="text-xs font-medium text-[#27E0D0]">About NeonFit</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#F4F6F8]">
          Strength &amp; Conditioning Equipment Built for Pakistan
        </h1>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-[#A5AFBD]">
          <p>
            NeonFit Gym Store supplies home lifters, personal training studios, and commercial gyms
            across Pakistan with transparent PKR pricing, verified steel specifications, and
            dependable nationwide logistics.
          </p>
          <p>
            From entry-level skipping ropes and resistance bands to Olympic 20 kg barbells, power
            racks, and multi-station cable crossover machines, every item in our catalogue includes
            clear dimensions, stock availability, and warranty terms.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-5">
            <p className="font-mono text-2xl font-bold text-[#D7FF3F]">7 Regions</p>
            <p className="mt-1 text-xs text-[#A5AFBD]">
              Deliveries spanning Punjab, Sindh, KP, ICT, Balochistan, AJK &amp; Gilgit-Baltistan.
            </p>
          </div>
          <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-5">
            <p className="font-mono text-2xl font-bold text-[#27E0D0]">PKR Pricing</p>
            <p className="mt-1 text-xs text-[#A5AFBD]">
              Upfront courier and heavy freight charges displayed before checkout payment.
            </p>
          </div>
          <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-5">
            <p className="font-mono text-2xl font-bold text-[#F4F6F8]">1–3 Yr</p>
            <p className="mt-1 text-xs text-[#A5AFBD]">
              Structural frame and mechanical warranties on racks, benches, and machines.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'shipping') {
    return (
      <div className="mx-auto max-w-[960px] px-4 py-12 sm:px-6">
        <div className="flex items-center gap-2 text-xs font-medium text-[#27E0D0]">
          <Truck className="h-4 w-4" />
          <span>Pakistan Logistics &amp; Freight</span>
        </div>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#F4F6F8]">
          Shipping &amp; Delivery Across Pakistan
        </h1>
        <p className="mt-2 text-sm text-[#A5AFBD]">
          Delivery charges and realistic arrival windows are calculated automatically at checkout
          based on your city and whether your order includes heavy commercial machines.
        </p>

        <div className="mt-8 overflow-x-auto rounded-xl border border-[#263144] bg-[#1A2230]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#263144] text-xs text-[#A5AFBD]">
              <tr>
                <th className="px-4 py-3 font-medium">Province / Territory</th>
                <th className="px-4 py-3 font-medium">Standard Parcel</th>
                <th className="px-4 py-3 font-medium">Heavy Equipment Freight</th>
                <th className="px-4 py-3 font-medium">COD Eligibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#263144] text-xs">
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F6F8]">Islamabad (ICT)</td>
                <td className="px-4 py-3 text-[#A5AFBD]">1–2 days · {formatPKR(450)}</td>
                <td className="px-4 py-3 text-[#A5AFBD]">2–4 days · {formatPKR(3500)}</td>
                <td className="px-4 py-3 text-[#27E0D0]">Up to PKR 150,000 (parcel)</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F6F8]">Punjab</td>
                <td className="px-4 py-3 text-[#A5AFBD]">2–4 days · {formatPKR(600)}</td>
                <td className="px-4 py-3 text-[#A5AFBD]">3–6 days · {formatPKR(5000)}</td>
                <td className="px-4 py-3 text-[#27E0D0]">Up to PKR 150,000 (parcel)</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F6F8]">Sindh</td>
                <td className="px-4 py-3 text-[#A5AFBD]">2–5 days · {formatPKR(650)}</td>
                <td className="px-4 py-3 text-[#A5AFBD]">4–7 days · {formatPKR(5500)}</td>
                <td className="px-4 py-3 text-[#27E0D0]">Up to PKR 150,000 (parcel)</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F6F8]">Khyber Pakhtunkhwa</td>
                <td className="px-4 py-3 text-[#A5AFBD]">3–5 days · {formatPKR(750)}</td>
                <td className="px-4 py-3 text-[#A5AFBD]">5–8 days · {formatPKR(6500)}</td>
                <td className="px-4 py-3 text-[#27E0D0]">Up to PKR 120,000 (parcel)</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F6F8]">Balochistan</td>
                <td className="px-4 py-3 text-[#A5AFBD]">4–7 days · {formatPKR(950)}</td>
                <td className="px-4 py-3 text-[#A5AFBD]">Quetta &amp; Hub · {formatPKR(8500)}</td>
                <td className="px-4 py-3 text-[#A5AFBD]">Quetta &amp; Hub up to PKR 75,000</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F6F8]">Azad Jammu &amp; Kashmir</td>
                <td className="px-4 py-3 text-[#A5AFBD]">4–6 days · {formatPKR(850)}</td>
                <td className="px-4 py-3 text-[#A5AFBD]">Mirpur &amp; Muzaffarabad · {formatPKR(7500)}</td>
                <td className="px-4 py-3 text-[#A5AFBD]">Up to PKR 75,000 (parcel)</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F6F8]">Gilgit-Baltistan</td>
                <td className="px-4 py-3 text-[#A5AFBD]">5–9 days · {formatPKR(1200)}</td>
                <td className="px-4 py-3 text-rose-300">Custom quote only</td>
                <td className="px-4 py-3 text-[#A5AFBD]">Card payment required</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-6 rounded-xl border border-[#263144] bg-[#1A2230] p-6 text-sm text-[#A5AFBD]">
          <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
            Heavy Equipment &amp; Free Shipping Rules
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              Standard parcel orders of <strong className="text-[#F4F6F8]">PKR 25,000 or more</strong>{' '}
              qualify for free standard courier delivery across ICT, Punjab, Sindh, KP, Balochistan,
              and AJK.
            </li>
            <li>
              Heavy machines (Pec Deck, Cable Crossover, Lat Pulldown, Leg Press, Leg Extension/Curl,
              Power Rack, Treadmill) ship via palletized freight and require online card payment
              prior to dispatch.
            </li>
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="mt-5 rounded-lg bg-[#D7FF3F] px-5 py-2.5 text-xs font-semibold text-[#10141C] cursor-pointer"
          >
            Browse Equipment
          </button>
        </div>
      </div>
    );
  }

  if (view === 'returns') {
    return (
      <div className="mx-auto max-w-[960px] px-4 py-12 sm:px-6">
        <p className="text-xs font-medium text-[#27E0D0]">Customer Assurance</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#F4F6F8]">
          Returns &amp; Refunds Policy
        </h1>
        <div className="mt-6 space-y-6 text-sm leading-relaxed text-[#A5AFBD]">
          <section className="rounded-xl border border-[#263144] bg-[#1A2230] p-6">
            <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
              1. 7-Day Inspection &amp; Return Window
            </h2>
            <p className="mt-2">
              Unused accessories, dumbbells, barbells, and benches in original unopened packaging
              may be returned within 7 calendar days of delivery.
            </p>
          </section>
          <section className="rounded-xl border border-[#263144] bg-[#1A2230] p-6">
            <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
              2. Damaged or Incorrect Items
            </h2>
            <p className="mt-2">
              Report any transit damage or missing hardware within 48 hours of delivery with photos
              via our Support page. NeonFit covers return pickup and replacement dispatch at zero
              additional cost.
            </p>
          </section>
          <section className="rounded-xl border border-[#263144] bg-[#1A2230] p-6">
            <h2 className="font-display text-base font-semibold text-[#F4F6F8]">
              3. Refund Processing
            </h2>
            <p className="mt-2">
              Card-paid orders are refunded back to the original payment method within 5–7 business
              days after warehouse inspection. Cash on Delivery refunds are issued via IBFT bank
              transfer in PKR.
            </p>
          </section>
        </div>
      </div>
    );
  }

  if (view === 'privacy') {
    return (
      <div className="mx-auto max-w-[960px] px-4 py-12 sm:px-6">
        <p className="text-xs font-medium text-[#27E0D0]">Legal &amp; Security</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#F4F6F8]">Privacy Policy</h1>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-[#A5AFBD]">
          <p>
            NeonFit collects only the customer contact and Pakistan delivery address fields
            required to process orders, coordinate courier dispatch, and provide warranty support.
          </p>
          <p>
            <strong className="text-[#F4F6F8]">Payment Credential Protection:</strong> NeonFit does
            not collect, transmit, or store raw card numbers, CVV/CVC codes, or PINs in its
            database. Card transactions are processed exclusively through a PCI DSS-compliant hosted
            gateway returning only a transaction reference and payment status.
          </p>
        </div>
      </div>
    );
  }

  if (view === 'terms') {
    return (
      <div className="mx-auto max-w-[960px] px-4 py-12 sm:px-6">
        <p className="text-xs font-medium text-[#27E0D0]">Legal</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#F4F6F8]">
          Terms &amp; Conditions
        </h1>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-[#A5AFBD]">
          <p>
            All product prices are listed in Pakistani Rupees (PKR). Availability and courier
            serviceability are verified before order confirmation.
          </p>
          <p>
            Commercial strength machines require flat ground-floor access for freight unloading.
            Customers should verify doorway and ceiling dimensions from each product&apos;s
            specification sheet prior to placing an order.
          </p>
        </div>
      </div>
    );
  }

  // Contact & Support + Order Lookup
  return (
    <div className="mx-auto max-w-[1040px] px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-[#F4F6F8]">
        Customer Support &amp; Order Lookup
      </h1>
      <p className="mt-1 text-sm text-[#A5AFBD]">
        Check an existing order status or message our Pakistan equipment and freight team.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Inquiry Form */}
        <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-semibold text-[#F4F6F8]">
            Send a Support Message
          </h2>

          {submitState === 'sent' && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#27E0D0]/40 bg-[#10141C] p-3.5 text-xs text-[#27E0D0]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Inquiry received. Our team will contact you on your Pakistan mobile number.</span>
            </div>
          )}

          {submitState === 'error' && (
            <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-950/35 p-3 text-xs text-rose-200">
              {submitError}
            </div>
          )}

          <form onSubmit={handleInquiry} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sup-name" className="block text-xs font-medium text-[#A5AFBD]">
                  Full Name *
                </label>
                <input
                  id="sup-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8]"
                />
              </div>
              <div>
                <label htmlFor="sup-mobile" className="block text-xs font-medium text-[#A5AFBD]">
                  Mobile Number *
                </label>
                <input
                  id="sup-mobile"
                  type="tel"
                  required
                  placeholder="0300-1234567"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 font-mono text-sm text-[#F4F6F8]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sup-email" className="block text-xs font-medium text-[#A5AFBD]">
                  Email (Optional)
                </label>
                <input
                  id="sup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8]"
                />
              </div>
              <div>
                <label htmlFor="sup-topic" className="block text-xs font-medium text-[#A5AFBD]">
                  Topic
                </label>
                <select
                  id="sup-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] px-3 text-sm text-[#F4F6F8]"
                >
                  <option>Product &amp; Spec Inquiry</option>
                  <option>Heavy Freight Quote</option>
                  <option>Order Status / Dispatch</option>
                  <option>Warranty &amp; Returns</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="sup-msg" className="block text-xs font-medium text-[#A5AFBD]">
                Message *
              </label>
              <textarea
                id="sup-msg"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us your city and which equipment you need help with..."
                className="mt-1 w-full rounded-lg border border-[#2A3548] bg-[#10141C] p-3 text-sm text-[#F4F6F8]"
              />
            </div>

            <button
              type="submit"
              disabled={submitState === 'sending'}
              className="min-h-[44px] rounded-lg bg-[#D7FF3F] px-6 py-2.5 text-sm font-semibold text-[#10141C] hover:bg-[#e5ff78] cursor-pointer"
            >
              {submitState === 'sending' ? 'Sending...' : 'Submit Inquiry'}
            </button>
          </form>
        </div>

        {/* Right: Order Lookup */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-6">
            <h2 className="font-display text-lg font-semibold text-[#F4F6F8]">
              Track Order by Reference
            </h2>
            <p className="mt-1 text-xs text-[#A5AFBD]">
              Enter your order reference (for example <span className="font-mono">NF-2026-1042</span>)
              to view order confirmation and payment status.
            </p>
            <form onSubmit={handleLookupOrder} className="mt-4 flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#A5AFBD]" />
                <input
                  type="text"
                  value={lookupRef}
                  onChange={(e) => setLookupRef(e.target.value)}
                  placeholder="NF-2026-1042"
                  className="h-10 w-full rounded-lg border border-[#2A3548] bg-[#10141C] pr-3 pl-9 font-mono text-sm text-[#F4F6F8]"
                />
              </div>
              <button
                type="submit"
                className="h-10 rounded-lg border border-[#27E0D0] px-4 text-xs font-semibold text-[#27E0D0] hover:bg-[#27E0D0] hover:text-[#10141C] cursor-pointer"
              >
                Lookup
              </button>
            </form>
            {lookupError && <p className="mt-2 text-xs text-rose-300">{lookupError}</p>}
          </div>

          <div className="rounded-xl border border-[#263144] bg-[#1A2230] p-6 text-xs text-[#A5AFBD]">
            <h3 className="font-display text-sm font-semibold text-[#F4F6F8]">
              Pakistan Operations Desk
            </h3>
            <p className="mt-2">Hours: Monday – Saturday, 9:00 AM – 7:00 PM PKT</p>
            <p className="mt-1">Dispatch Hubs: Lahore · Karachi · Islamabad</p>
            <p className="mt-1 font-mono text-[#F4F6F8]">support@neonfit.pk</p>
          </div>
        </div>
      </div>
    </div>
  );
};
