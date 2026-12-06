import type { DeliveryQuoteResponse, Product, ProvinceCode } from '../types.ts';

interface ZoneRule {
  courierParcel: string;
  courierFreight: string;
  parcelDays: string;
  freightDays: string;
  parcelFeePkr: number;
  freightBaseFeePkr: number;
  heavyFreightCities: string[] | 'ALL';
  codMaxOrderPkr: number;
  codAllowed: boolean;
}

const ZONE_RULES: Record<ProvinceCode, ZoneRule> = {
  ICT: {
    courierParcel: 'TCS Express & Leopards Overnight',
    courierFreight: 'NeonFit Fleet & Daewoo Heavy Cargo',
    parcelDays: '1–2 business days',
    freightDays: '2–4 business days',
    parcelFeePkr: 450,
    freightBaseFeePkr: 3500,
    heavyFreightCities: 'ALL',
    codMaxOrderPkr: 150000,
    codAllowed: true,
  },
  PB: {
    courierParcel: 'TCS Standard & Trax Express',
    courierFreight: 'NeonFit Fleet & Daewoo Heavy Cargo',
    parcelDays: '2–4 business days',
    freightDays: '3–6 business days',
    parcelFeePkr: 600,
    freightBaseFeePkr: 5000,
    heavyFreightCities: 'ALL',
    codMaxOrderPkr: 150000,
    codAllowed: true,
  },
  SD: {
    courierParcel: 'TCS Express & BlueEX Logistics',
    courierFreight: 'NeonFit Karachi Hub & Heavy Cargo',
    parcelDays: '2–5 business days',
    freightDays: '4–7 business days',
    parcelFeePkr: 650,
    freightBaseFeePkr: 5500,
    heavyFreightCities: 'ALL',
    codMaxOrderPkr: 150000,
    codAllowed: true,
  },
  KP: {
    courierParcel: 'TCS & Leopards Courier',
    courierFreight: 'Daewoo Heavy Cargo & Regional Freight',
    parcelDays: '3–5 business days',
    freightDays: '5–8 business days',
    parcelFeePkr: 750,
    freightBaseFeePkr: 6500,
    heavyFreightCities: ['Peshawar', 'Abbottabad', 'Mardan', 'Swat (Mingora)', 'Mansehra', 'Nowshera'],
    codMaxOrderPkr: 120000,
    codAllowed: true,
  },
  BA: {
    courierParcel: 'TCS Overland Express',
    courierFreight: 'Regional Commercial Freight',
    parcelDays: '4–7 business days',
    freightDays: '6–10 business days',
    parcelFeePkr: 950,
    freightBaseFeePkr: 8500,
    heavyFreightCities: ['Quetta', 'Hub'],
    codMaxOrderPkr: 75000,
    codAllowed: true,
  },
  AJK: {
    courierParcel: 'TCS & Pakistan Post Express',
    courierFreight: 'Regional Freight Carrier',
    parcelDays: '4–6 business days',
    freightDays: '6–9 business days',
    parcelFeePkr: 850,
    freightBaseFeePkr: 7500,
    heavyFreightCities: ['Muzaffarabad', 'Mirpur'],
    codMaxOrderPkr: 75000,
    codAllowed: true,
  },
  GB: {
    courierParcel: 'Pakistan Post & Northern Express',
    courierFreight: 'Unavailable via automated freight',
    parcelDays: '5–9 business days',
    freightDays: 'Unavailable',
    parcelFeePkr: 1200,
    freightBaseFeePkr: 0,
    heavyFreightCities: [],
    codMaxOrderPkr: 0,
    codAllowed: false,
  },
};

export const FREE_PARCEL_SHIPPING_THRESHOLD_PKR = 25000;

export function calculatePakistanDeliveryQuote(params: {
  province: ProvinceCode;
  city: string;
  lineItems: { product: Product; quantity: number }[];
}): DeliveryQuoteResponse {
  const { province, city, lineItems } = params;
  const rule = ZONE_RULES[province];

  if (!rule) {
    return {
      serviceable: false,
      courier_name: 'Unassigned',
      tier_label: 'Unknown Zone',
      estimated_window: 'Unavailable',
      delivery_fee_pkr: 0,
      cod_available: false,
      free_shipping_applied: false,
      subtotal_pkr: 0,
      total_pkr: 0,
      error_message: 'Please select a valid province or territory in Pakistan.',
    };
  }

  let subtotal_pkr = 0;
  let hasHeavyFreight = false;
  let heavyCount = 0;

  for (const item of lineItems) {
    subtotal_pkr += item.product.price_pkr * item.quantity;
    if (item.product.heavy_freight) {
      hasHeavyFreight = true;
      heavyCount += item.quantity;
    }
  }

  const normalizedCity = city.trim();

  if (hasHeavyFreight) {
    const citySupported =
      rule.heavyFreightCities === 'ALL' ||
      rule.heavyFreightCities.some((c) => c.toLowerCase() === normalizedCity.toLowerCase());

    if (!citySupported) {
      return {
        serviceable: false,
        courier_name: rule.courierFreight,
        tier_label: 'Heavy Equipment Freight',
        estimated_window: 'Not serviceable online',
        delivery_fee_pkr: 0,
        cod_available: false,
        cod_restriction_reason: 'Heavy freight machines cannot be shipped automatically to this city.',
        free_shipping_applied: false,
        subtotal_pkr,
        total_pkr: subtotal_pkr,
        error_message: `Heavy freight equipment in your cart is not currently serviceable for automated checkout in ${normalizedCity || province}. Remove heavy machines or contact NeonFit Commercial Logistics for a custom truck quote.`,
      };
    }

    const extraHeavyUnits = Math.max(0, heavyCount - 1);
    const delivery_fee_pkr = rule.freightBaseFeePkr + extraHeavyUnits * 2000;
    const total_pkr = subtotal_pkr + delivery_fee_pkr;

    return {
      serviceable: true,
      courier_name: rule.courierFreight,
      tier_label: 'Heavy Equipment Freight',
      estimated_window: rule.freightDays,
      delivery_fee_pkr,
      cod_available: false,
      cod_restriction_reason:
        'Orders containing heavy commercial machines require online card payment prior to dispatch.',
      freight_note:
        'Includes palletized heavy freight handling and ground-floor unloading. Optional technician assembly can be arranged on delivery confirmation.',
      free_shipping_applied: false,
      subtotal_pkr,
      total_pkr,
    };
  }

  const free_shipping_applied = subtotal_pkr >= FREE_PARCEL_SHIPPING_THRESHOLD_PKR && province !== 'GB';
  const delivery_fee_pkr = free_shipping_applied ? 0 : rule.parcelFeePkr;
  const total_pkr = subtotal_pkr + delivery_fee_pkr;

  const isMajorBalochistanCity =
    province !== 'BA' || ['quetta', 'hub'].includes(normalizedCity.toLowerCase());

  let cod_available = rule.codAllowed && isMajorBalochistanCity && total_pkr <= rule.codMaxOrderPkr;
  let cod_restriction_reason: string | undefined;

  if (!rule.codAllowed) {
    cod_available = false;
    cod_restriction_reason = `Cash on Delivery is not available for ${province} courier routes. Please complete payment using Online Card Checkout.`;
  } else if (!isMajorBalochistanCity) {
    cod_available = false;
    cod_restriction_reason = `Cash on Delivery in Balochistan is currently enabled for Quetta and Hub only. Card checkout is required for ${normalizedCity}.`;
  } else if (total_pkr > rule.codMaxOrderPkr) {
    cod_available = false;
    cod_restriction_reason = `Cash on Delivery is capped at PKR ${rule.codMaxOrderPkr.toLocaleString('en-PK')} for this region. Please use Online Card Payment.`;
  }

  return {
    serviceable: true,
    courier_name: rule.courierParcel,
    tier_label: 'Standard Nationwide Courier',
    estimated_window: rule.parcelDays,
    delivery_fee_pkr,
    cod_available,
    cod_restriction_reason,
    free_shipping_applied,
    subtotal_pkr,
    total_pkr,
  };
}
