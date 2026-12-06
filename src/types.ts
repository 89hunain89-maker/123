export type ProvinceCode = 'ICT' | 'PB' | 'SD' | 'KP' | 'BA' | 'GB' | 'AJK';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled'
  | 'Refunded';

export type PaymentMethod = 'COD' | 'CARD_GATEWAY';

export type PaymentStatus =
  | 'Pending'
  | 'Paid'
  | 'Failed'
  | 'Cancelled'
  | 'Refund_Required'
  | 'Refunded';

export interface Category {
  category_id: string;
  category_name: string;
  slug: string;
  description: string;
  image_url: string;
}

export interface ProductSpecifications {
  weight: string;
  dimensions: string;
  material: string;
  usage_tier: string;
  freight_note?: string;
}

export interface Product {
  product_id: string;
  name: string;
  category_id: string;
  short_description: string;
  description: string;
  price_pkr: number;
  stock_quantity: number;
  sku: string;
  images: string[];
  visual_key: string;
  specifications: ProductSpecifications;
  warranty: string;
  heavy_freight: boolean;
  featured: boolean;
  active_status: boolean;
}

export interface CartItem {
  product_id: string;
  quantity: number;
}

export interface CustomerInfo {
  full_name: string;
  mobile: string;
  email?: string;
}

export interface AddressInfo {
  province: ProvinceCode;
  city: string;
  area: string;
  street_address: string;
  postal_code?: string;
  delivery_notes?: string;
}

export interface DeliveryQuoteItemInput {
  product_id: string;
  quantity: number;
}

export interface DeliveryQuoteResponse {
  serviceable: boolean;
  courier_name: string;
  tier_label: string;
  estimated_window: string;
  delivery_fee_pkr: number;
  cod_available: boolean;
  cod_restriction_reason?: string;
  freight_note?: string;
  free_shipping_applied: boolean;
  subtotal_pkr: number;
  total_pkr: number;
  error_message?: string;
}

export interface OrderItem {
  order_item_id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  sku: string;
  quantity: number;
  unit_price_pkr: number;
  line_total: number;
}

export interface PaymentRecord {
  payment_id: string;
  order_id: string;
  provider: string;
  method: PaymentMethod;
  transaction_reference: string;
  amount_pkr: number;
  payment_status: PaymentStatus;
  card_last4?: string;
  card_brand?: string;
  created_at: string;
}

export interface Order {
  order_id: string;
  order_reference: string;
  customer: CustomerInfo;
  address: AddressInfo;
  items: OrderItem[];
  subtotal_pkr: number;
  delivery_fee_pkr: number;
  total_pkr: number;
  delivery_estimate: string;
  courier_name: string;
  freight_note?: string;
  order_status: OrderStatus;
  payment: PaymentRecord;
  created_at: string;
}

export interface SupportInquiry {
  inquiry_id: string;
  name: string;
  mobile: string;
  email: string;
  topic: string;
  message: string;
  created_at: string;
}

export const PAKISTAN_PROVINCES: {
  code: ProvinceCode;
  name: string;
  cities: string[];
}[] = [
  {
    code: 'ICT',
    name: 'Islamabad Capital Territory',
    cities: ['Islamabad'],
  },
  {
    code: 'PB',
    name: 'Punjab',
    cities: [
      'Lahore',
      'Rawalpindi',
      'Faisalabad',
      'Multan',
      'Gujranwala',
      'Sialkot',
      'Bahawalpur',
      'Sargodha',
      'Gujrat',
      'Sheikhupura',
      'Sahiwal',
      'Jhelum',
      'Rahim Yar Khan',
    ],
  },
  {
    code: 'SD',
    name: 'Sindh',
    cities: ['Karachi', 'Hyderabad', 'Sukkur', 'Larkana', 'Mirpurkhas', 'Nawabshah', 'Jamshoro'],
  },
  {
    code: 'KP',
    name: 'Khyber Pakhtunkhwa',
    cities: ['Peshawar', 'Abbottabad', 'Mardan', 'Swat (Mingora)', 'Mansehra', 'Kohat', 'Nowshera', 'Dera Ismail Khan'],
  },
  {
    code: 'BA',
    name: 'Balochistan',
    cities: ['Quetta', 'Hub', 'Gwadar', 'Khuzdar', 'Turbat'],
  },
  {
    code: 'AJK',
    name: 'Azad Jammu & Kashmir',
    cities: ['Muzaffarabad', 'Mirpur', 'Rawalakot', 'Kotli'],
  },
  {
    code: 'GB',
    name: 'Gilgit-Baltistan',
    cities: ['Gilgit', 'Skardu', 'Hunza'],
  },
];

export function formatPKR(amount: number): string {
  return `PKR ${Math.round(amount).toLocaleString('en-PK')}`;
}
