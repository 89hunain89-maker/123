import React from 'react';
import type { AppView } from './Header';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="border-t border-[#263144] bg-[#10141C]">
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-1">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="font-display text-xl font-extrabold tracking-tight text-[#F4F6F8] cursor-pointer"
            >
              NEON<span className="text-[#D7FF3F]">FIT</span>
            </button>
            <p className="mt-3 text-xs leading-relaxed text-[#A5AFBD]">
              Commercial and home-gym equipment built for lifters and training facilities across
              Pakistan. All prices in PKR.
            </p>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold text-[#F4F6F8]">Store</h3>
            <ul className="mt-3 space-y-2 text-xs text-[#A5AFBD]">
              <li>
                <button type="button" onClick={() => onNavigate('home')} className="hover:text-[#27E0D0] cursor-pointer">
                  Home
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('shop')} className="hover:text-[#27E0D0] cursor-pointer">
                  Shop Catalogue
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#27E0D0] cursor-pointer">
                  About NeonFit
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#27E0D0] cursor-pointer">
                  Contact &amp; Support
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold text-[#F4F6F8]">
              Delivery &amp; Policies
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[#A5AFBD]">
              <li>
                <button type="button" onClick={() => onNavigate('shipping')} className="hover:text-[#27E0D0] cursor-pointer">
                  Shipping &amp; Delivery
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('returns')} className="hover:text-[#27E0D0] cursor-pointer">
                  Returns &amp; Refunds
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-[#27E0D0] cursor-pointer">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('terms')} className="hover:text-[#27E0D0] cursor-pointer">
                  Terms &amp; Conditions
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold text-[#F4F6F8]">Operations</h3>
            <ul className="mt-3 space-y-2 text-xs text-[#A5AFBD]">
              <li>Nationwide Courier &amp; Heavy Freight</li>
              <li>Cash on Delivery &amp; Hosted Card Checkout</li>
              <li>
                <button type="button" onClick={() => onNavigate('admin')} className="text-[#27E0D0] hover:underline cursor-pointer">
                  Store Admin Portal
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#263144] pt-6 text-xs text-[#A5AFBD]">
          <p>© {new Date().getFullYear()} NeonFit Gym Store Pakistan. All rights reserved.</p>
          <p>Currency: PKR (Pakistani Rupees)</p>
        </div>
      </div>
    </footer>
  );
};
