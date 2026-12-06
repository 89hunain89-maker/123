import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { calculatePakistanDeliveryQuote } from './server/pakistanDelivery.ts';
import { NeonFitStore } from './server/store.ts';
import type {
  AddressInfo,
  Category,
  CustomerInfo,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  ProvinceCode,
} from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const TOKEN_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const store = new NeonFitStore();

const VALID_PROVINCES: ProvinceCode[] = ['ICT', 'PB', 'SD', 'KP', 'BA', 'GB', 'AJK'];
const VALID_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Dispatched',
  'Delivered',
  'Cancelled',
  'Refunded',
];

function createAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: Date.now() + 1000 * 60 * 60 * 8,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function hashPasscode(passcode: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyEnvPasscode(input: string, envPasscode: string): boolean {
  const a = Buffer.from(input);
  const b = Buffer.from(envPasscode);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isValidPakistanMobile(mobile: string): boolean {
  const cleaned = mobile.replace(/[\s-]/g, '');
  return /^(\+92|0)?3\d{9}$/.test(cleaned);
}

function validateCustomerAndAddress(
  customer: Partial<CustomerInfo> | undefined,
  address: Partial<AddressInfo> | undefined
): string | null {
  if (!customer || typeof customer.full_name !== 'string' || customer.full_name.trim().length < 2) {
    return 'Full name is required (at least 2 characters).';
  }
  if (typeof customer.mobile !== 'string' || !isValidPakistanMobile(customer.mobile)) {
    return 'Please enter a valid Pakistan mobile number (e.g. 0300-1234567 or +923001234567).';
  }
  if (customer.email && customer.email.trim().length > 0) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) {
      return 'Please enter a valid email address or leave it blank.';
    }
  }
  if (!address || !VALID_PROVINCES.includes(address.province as ProvinceCode)) {
    return 'Please select a valid province or territory in Pakistan.';
  }
  if (typeof address.city !== 'string' || address.city.trim().length < 2) {
    return 'Please enter or select your delivery city.';
  }
  if (typeof address.area !== 'string' || address.area.trim().length < 2) {
    return 'Please enter your area, sector, or neighbourhood.';
  }
  if (typeof address.street_address !== 'string' || address.street_address.trim().length < 5) {
    return 'Please enter a complete street address (house/flat number and street).';
  }
  if (address.postal_code && address.postal_code.trim().length > 0) {
    if (!/^\d{5}$/.test(address.postal_code.trim())) {
      return 'Pakistan postal codes must be 5 digits if provided.';
    }
  }
  return null;
}

function resolveCartLineItems(rawItems: unknown): {
  ok: boolean;
  lineItems?: { product: Product; quantity: number }[];
  error?: string;
} {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: 'Your cart is empty.' };
  }

  const lineItems: { product: Product; quantity: number }[] = [];
  const seen = new Set<string>();

  for (const raw of rawItems) {
    if (
      !raw ||
      typeof raw !== 'object' ||
      typeof (raw as { product_id?: unknown }).product_id !== 'string' ||
      typeof (raw as { quantity?: unknown }).quantity !== 'number'
    ) {
      return { ok: false, error: 'Invalid cart item payload.' };
    }
    const product_id = (raw as { product_id: string }).product_id;
    const quantity = Math.floor((raw as { quantity: number }).quantity);

    if (quantity < 1 || quantity > 50 || seen.has(product_id)) {
      return { ok: false, error: 'Invalid quantity or duplicate product entry.' };
    }
    seen.add(product_id);

    const product = store.getProductById(product_id);
    if (!product || !product.active_status) {
      return { ok: false, error: 'One or more products in your cart are unavailable.' };
    }
    if (product.stock_quantity < quantity) {
      return {
        ok: false,
        error: `Only ${product.stock_quantity} unit(s) available for ${product.name}.`,
      };
    }

    lineItems.push({ product, quantity });
  }

  return { ok: true, lineItems };
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const token = auth.slice('Bearer '.length).trim();
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Session expired or invalid admin token.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Public catalogue routes
  app.get('/api/categories', (_req, res) => {
    res.json({ categories: store.getCategories() });
  });

  app.get('/api/products', (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const minPrice = Number(req.query.minPrice);
    const maxPrice = Number(req.query.maxPrice);
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';

    let products = store.getProducts(false);

    if (category && category !== 'all') {
      products = products.filter((p) => p.category_id === category);
    }
    if (search) {
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          p.short_description.toLowerCase().includes(search) ||
          p.sku.toLowerCase().includes(search)
      );
    }
    if (!Number.isNaN(minPrice) && minPrice > 0) {
      products = products.filter((p) => p.price_pkr >= minPrice);
    }
    if (!Number.isNaN(maxPrice) && maxPrice > 0) {
      products = products.filter((p) => p.price_pkr <= maxPrice);
    }

    if (sort === 'price_asc') {
      products = [...products].sort((a, b) => a.price_pkr - b.price_pkr);
    } else if (sort === 'price_desc') {
      products = [...products].sort((a, b) => b.price_pkr - a.price_pkr);
    } else {
      products = [...products].sort((a, b) => Number(b.featured) - Number(a.featured));
    }

    res.json({ products });
  });

  app.get('/api/products/:id', (req, res) => {
    const prod = store.getProductById(req.params.id);
    if (!prod || !prod.active_status) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ product: prod });
  });

  // Pakistan Delivery Quote API (FR-06)
  app.post('/api/delivery/quote', (req, res) => {
    const { province, city, items } = req.body as {
      province?: ProvinceCode;
      city?: string;
      items?: unknown;
    };

    if (!province || !VALID_PROVINCES.includes(province)) {
      res.status(400).json({ error: 'Valid Pakistan province/territory is required.' });
      return;
    }

    const resolved = resolveCartLineItems(items);
    if (!resolved.ok || !resolved.lineItems) {
      res.status(400).json({ error: resolved.error || 'Invalid cart items.' });
      return;
    }

    const quote = calculatePakistanDeliveryQuote({
      province,
      city: typeof city === 'string' && city.trim() ? city.trim() : 'Islamabad',
      lineItems: resolved.lineItems,
    });

    res.json({ quote });
  });

  // Checkout & Order Creation (COD or Hosted Gateway Initiation)
  // Note: NeonFit NEVER accepts or stores raw card numbers, CVV, or PINs here.
  app.post('/api/orders/checkout', (req, res) => {
    const { customer, address, items, payment_method } = req.body as {
      customer?: CustomerInfo;
      address?: AddressInfo;
      items?: unknown;
      payment_method?: PaymentMethod;
    };

    const validationError = validateCustomerAndAddress(customer, address);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }

    if (payment_method !== 'COD' && payment_method !== 'CARD_GATEWAY') {
      res.status(400).json({ error: 'Unsupported payment method selected.' });
      return;
    }

    const resolved = resolveCartLineItems(items);
    if (!resolved.ok || !resolved.lineItems) {
      res.status(400).json({ error: resolved.error || 'Unable to verify cart stock.' });
      return;
    }

    const quote = calculatePakistanDeliveryQuote({
      province: address!.province,
      city: address!.city,
      lineItems: resolved.lineItems,
    });

    if (!quote.serviceable) {
      res.status(400).json({ error: quote.error_message || 'Delivery address is not serviceable.' });
      return;
    }

    if (payment_method === 'COD' && !quote.cod_available) {
      res.status(400).json({
        error: quote.cod_restriction_reason || 'Cash on Delivery is not available for this order.',
      });
      return;
    }

    const orderId = `ord_${crypto.randomUUID().slice(0, 8)}`;
    const orderReference = store.nextOrderReference();
    const nowIso = new Date().toISOString();

    const orderItems: OrderItem[] = resolved.lineItems.map(({ product, quantity }, i) => ({
      order_item_id: `oi_${orderId}_${i + 1}`,
      order_id: orderId,
      product_id: product.product_id,
      product_name: product.name,
      sku: product.sku,
      quantity,
      unit_price_pkr: product.price_pkr,
      line_total: product.price_pkr * quantity,
    }));

    if (payment_method === 'COD') {
      const stockResult = store.decrementStock(
        resolved.lineItems.map((li) => ({ product_id: li.product.product_id, quantity: li.quantity }))
      );
      if (!stockResult.ok) {
        res.status(409).json({ error: stockResult.error });
        return;
      }

      const order: Order = {
        order_id: orderId,
        order_reference: orderReference,
        customer: {
          full_name: customer!.full_name.trim(),
          mobile: customer!.mobile.trim(),
          email: customer!.email?.trim() || undefined,
        },
        address: {
          province: address!.province,
          city: address!.city.trim(),
          area: address!.area.trim(),
          street_address: address!.street_address.trim(),
          postal_code: address!.postal_code?.trim() || undefined,
          delivery_notes: address!.delivery_notes?.trim() || undefined,
        },
        items: orderItems,
        subtotal_pkr: quote.subtotal_pkr,
        delivery_fee_pkr: quote.delivery_fee_pkr,
        total_pkr: quote.total_pkr,
        delivery_estimate: quote.estimated_window,
        courier_name: quote.courier_name,
        freight_note: quote.freight_note,
        order_status: 'Confirmed',
        payment: {
          payment_id: `pay_${crypto.randomUUID().slice(0, 8)}`,
          order_id: orderId,
          provider: 'Cash on Delivery (Courier)',
          method: 'COD',
          transaction_reference: `COD-${orderReference}`,
          amount_pkr: quote.total_pkr,
          payment_status: 'Pending',
          created_at: nowIso,
        },
        created_at: nowIso,
      };

      store.addOrder(order);
      res.status(201).json({ requires_gateway: false, order });
      return;
    }

    // Online Card Payment via Hosted Gateway Session
    // Order starts as Pending / unpaid until gateway confirms authorization.
    const gatewaySessionId = `gw_sess_${crypto.randomUUID().slice(0, 12)}`;
    const order: Order = {
      order_id: orderId,
      order_reference: orderReference,
      customer: {
        full_name: customer!.full_name.trim(),
        mobile: customer!.mobile.trim(),
        email: customer!.email?.trim() || undefined,
      },
      address: {
        province: address!.province,
        city: address!.city.trim(),
        area: address!.area.trim(),
        street_address: address!.street_address.trim(),
        postal_code: address!.postal_code?.trim() || undefined,
        delivery_notes: address!.delivery_notes?.trim() || undefined,
      },
      items: orderItems,
      subtotal_pkr: quote.subtotal_pkr,
      delivery_fee_pkr: quote.delivery_fee_pkr,
      total_pkr: quote.total_pkr,
      delivery_estimate: quote.estimated_window,
      courier_name: quote.courier_name,
      freight_note: quote.freight_note,
      order_status: 'Pending',
      payment: {
        payment_id: `pay_${crypto.randomUUID().slice(0, 8)}`,
        order_id: orderId,
        provider: 'PayFast PK Hosted Checkout',
        method: 'CARD_GATEWAY',
        transaction_reference: gatewaySessionId,
        amount_pkr: quote.total_pkr,
        payment_status: 'Pending',
        created_at: nowIso,
      },
      created_at: nowIso,
    };

    store.addOrder(order);
    store.pendingSessions.set(gatewaySessionId, {
      session_id: gatewaySessionId,
      order_id: orderId,
      amount_pkr: quote.total_pkr,
      created_at: nowIso,
    });

    res.status(201).json({
      requires_gateway: true,
      gateway_session_id: gatewaySessionId,
      order,
    });
  });

  // Hosted Payment Gateway Callback / Completion Endpoint
  // Receives ONLY tokenized gateway outcome metadata (never raw card/CVV).
  app.post('/api/payments/gateway-complete', (req, res) => {
    const { gateway_session_id, outcome, card_last4, card_brand } = req.body as {
      gateway_session_id?: string;
      outcome?: 'AUTHORIZED' | 'DECLINED' | 'CANCELLED';
      card_last4?: string;
      card_brand?: string;
    };

    if (!gateway_session_id || !store.pendingSessions.has(gateway_session_id)) {
      res.status(404).json({ error: 'Payment gateway session not found or already finalized.' });
      return;
    }

    const session = store.pendingSessions.get(gateway_session_id)!;
    const order = store.getOrderById(session.order_id);
    if (!order) {
      res.status(404).json({ error: 'Order associated with payment session not found.' });
      return;
    }

    store.pendingSessions.delete(gateway_session_id);

    const safeLast4 =
      typeof card_last4 === 'string' && /^\d{4}$/.test(card_last4) ? card_last4 : undefined;
    const safeBrand =
      typeof card_brand === 'string' && ['Visa', 'Mastercard', 'PayPak', 'UnionPay'].includes(card_brand)
        ? card_brand
        : undefined;

    if (outcome === 'AUTHORIZED') {
      const stockResult = store.decrementStock(
        order.items.map((it) => ({ product_id: it.product_id, quantity: it.quantity }))
      );
      if (!stockResult.ok) {
        const failedOrder = store.updateOrder(order.order_id, {
          order_status: 'Cancelled',
          payment: {
            ...order.payment,
            payment_status: 'Failed',
            transaction_reference: `FAIL-STK-${order.order_reference}`,
          },
        });
        res.status(409).json({
          error: stockResult.error || 'Stock changed before payment completed.',
          order: failedOrder,
        });
        return;
      }

      const txnRef = `PF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const confirmedOrder = store.updateOrder(order.order_id, {
        order_status: 'Confirmed',
        payment: {
          ...order.payment,
          payment_status: 'Paid',
          transaction_reference: txnRef,
          card_last4: safeLast4,
          card_brand: safeBrand,
        },
      });

      res.json({ success: true, order: confirmedOrder });
      return;
    }

    // Failed or Cancelled payments NEVER mark the order as Paid or Confirmed
    const statusLabel = outcome === 'CANCELLED' ? 'Cancelled' : 'Failed';
    const updated = store.updateOrder(order.order_id, {
      order_status: outcome === 'CANCELLED' ? 'Cancelled' : 'Pending',
      payment: {
        ...order.payment,
        payment_status: statusLabel,
        transaction_reference: `${outcome === 'CANCELLED' ? 'CANC' : 'DECL'}-${crypto
          .randomBytes(3)
          .toString('hex')
          .toUpperCase()}`,
        card_last4: safeLast4,
        card_brand: safeBrand,
      },
    });

    res.status(402).json({
      success: false,
      error:
        outcome === 'CANCELLED'
          ? 'Card payment was cancelled at the payment gateway. Your order has not been charged or confirmed.'
          : 'Card payment was declined by the issuing bank. Please verify card details or switch to Cash on Delivery.',
      order: updated,
    });
  });

  // Public Order Lookup by Reference (Order Confirmation / Tracking)
  app.get('/api/orders/:reference', (req, res) => {
    const order = store.getOrderById(req.params.reference);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order });
  });

  // Support Inquiry Form
  app.post('/api/support/inquiry', (req, res) => {
    const { name, mobile, email, topic, message } = req.body as {
      name?: string;
      mobile?: string;
      email?: string;
      topic?: string;
      message?: string;
    };

    if (!name || name.trim().length < 2) {
      res.status(400).json({ error: 'Please enter your name.' });
      return;
    }
    if (!mobile || !isValidPakistanMobile(mobile)) {
      res.status(400).json({ error: 'Please provide a valid Pakistan mobile number.' });
      return;
    }
    if (!message || message.trim().length < 8) {
      res.status(400).json({ error: 'Please describe your inquiry (at least 8 characters).' });
      return;
    }

    const inquiry = store.addInquiry({
      inquiry_id: `inq_${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      mobile: mobile.trim(),
      email: typeof email === 'string' ? email.trim() : '',
      topic: typeof topic === 'string' && topic.trim() ? topic.trim() : 'General Support',
      message: message.trim(),
      created_at: new Date().toISOString(),
    });

    res.status(201).json({ inquiry });
  });

  // Admin Auth Status, First-Run Setup, and Login
  app.get('/api/admin/status', (_req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const savedCred = store.getAdminCredential();
    res.json({
      needsSetup: !envPasscode && !savedCred,
      envConfigured: Boolean(envPasscode),
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode || store.getAdminCredential()) {
      res.status(403).json({ error: 'Admin passcode is already configured.' });
      return;
    }

    const { passcode } = req.body as { passcode?: string };
    if (typeof passcode !== 'string' || passcode.trim().length < 8) {
      res.status(400).json({ error: 'Admin passcode must be at least 8 characters.' });
      return;
    }

    const { salt, hash } = hashPasscode(passcode.trim());
    store.setAdminCredential({
      salt,
      hash,
      created_at: new Date().toISOString(),
    });

    const token = createAdminToken();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const { passcode } = req.body as { passcode?: string };
    if (typeof passcode !== 'string' || !passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      if (!verifyEnvPasscode(passcode, envPasscode)) {
        res.status(401).json({ error: 'Incorrect admin passcode.' });
        return;
      }
      res.json({ token: createAdminToken() });
      return;
    }

    const saved = store.getAdminCredential();
    if (!saved) {
      res.status(400).json({ error: 'Admin setup has not been completed yet.' });
      return;
    }

    const attempt = hashPasscode(passcode, saved.salt);
    const a = Buffer.from(attempt.hash, 'hex');
    const b = Buffer.from(saved.hash, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Incorrect admin passcode.' });
      return;
    }

    res.json({ token: createAdminToken() });
  });

  // Protected Admin Endpoints (FR-09 & FR-10)
  app.get('/api/admin/products', requireAdmin, (_req, res) => {
    res.json({ products: store.getProducts(true), categories: store.getCategories() });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const body = req.body as Partial<Product>;
    if (!body.name || typeof body.name !== 'string' || body.name.trim().length < 2) {
      res.status(400).json({ error: 'Product name is required.' });
      return;
    }
    if (typeof body.price_pkr !== 'number' || body.price_pkr <= 0) {
      res.status(400).json({ error: 'Valid PKR price is required.' });
      return;
    }
    if (typeof body.stock_quantity !== 'number' || body.stock_quantity < 0) {
      res.status(400).json({ error: 'Valid non-negative stock quantity is required.' });
      return;
    }

    const categories = store.getCategories();
    const category = categories.find((c) => c.category_id === body.category_id) || categories[0];

    const newProduct: Product = {
      product_id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      name: body.name.trim(),
      category_id: category.category_id,
      short_description:
        (body.short_description && body.short_description.trim()) ||
        (body.description && body.description.trim().slice(0, 90)) ||
        'Commercial-grade gym equipment.',
      description:
        (body.description && body.description.trim()) ||
        (body.short_description && body.short_description.trim()) ||
        'Heavy-duty fitness equipment engineered for Pakistan home and commercial gyms.',
      price_pkr: Math.round(body.price_pkr),
      stock_quantity: Math.floor(body.stock_quantity),
      sku:
        (body.sku && body.sku.trim().toUpperCase()) ||
        `NF-CUS-${Math.floor(100 + Math.random() * 900)}`,
      images:
        Array.isArray(body.images) && body.images.length > 0 && body.images[0]
          ? body.images.filter((u) => typeof u === 'string' && (u.startsWith('/') || u.startsWith('https://')))
          : [category.image_url],
      visual_key: body.visual_key || 'custom_equipment',
      specifications: {
        weight: body.specifications?.weight || 'Standard commercial spec',
        dimensions: body.specifications?.dimensions || 'Standard footprint',
        material: body.specifications?.material || 'Powder-coated steel / rubber',
        usage_tier: body.specifications?.usage_tier || 'Home & Commercial Gym',
        freight_note: body.heavy_freight
          ? body.specifications?.freight_note || 'Heavy freight delivery required.'
          : undefined,
      },
      warranty: body.warranty?.trim() || '1-year manufacturer warranty',
      heavy_freight: Boolean(body.heavy_freight),
      featured: Boolean(body.featured),
      active_status: body.active_status !== undefined ? Boolean(body.active_status) : true,
    };

    store.addProduct(newProduct);
    res.status(201).json({ product: newProduct });
  });

  app.patch('/api/admin/products/:id', requireAdmin, (req, res) => {
    const body = req.body as Partial<Product>;
    const existing = store.getProductById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const patch: Partial<Product> = {};
    if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim();
    if (typeof body.category_id === 'string') patch.category_id = body.category_id;
    if (typeof body.short_description === 'string') patch.short_description = body.short_description.trim();
    if (typeof body.description === 'string') patch.description = body.description.trim();
    if (typeof body.price_pkr === 'number' && body.price_pkr > 0) {
      patch.price_pkr = Math.round(body.price_pkr);
    }
    if (typeof body.stock_quantity === 'number' && body.stock_quantity >= 0) {
      patch.stock_quantity = Math.floor(body.stock_quantity);
    }
    if (typeof body.sku === 'string' && body.sku.trim()) patch.sku = body.sku.trim().toUpperCase();
    if (typeof body.warranty === 'string') patch.warranty = body.warranty.trim();
    if (typeof body.heavy_freight === 'boolean') patch.heavy_freight = body.heavy_freight;
    if (typeof body.featured === 'boolean') patch.featured = body.featured;
    if (typeof body.active_status === 'boolean') patch.active_status = body.active_status;
    if (Array.isArray(body.images) && body.images.length > 0) {
      const safeImages = body.images.filter(
        (u) => typeof u === 'string' && (u.startsWith('/') || u.startsWith('https://'))
      );
      if (safeImages.length > 0) patch.images = safeImages;
    }
    if (body.specifications) {
      patch.specifications = { ...existing.specifications, ...body.specifications };
    }

    const updated = store.updateProduct(req.params.id, patch);
    res.json({ product: updated });
  });

  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const { category_name, description, image_url } = req.body as Partial<Category>;
    if (!category_name || category_name.trim().length < 2) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const slug = category_name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const cat: Category = {
      category_id: `cat-${slug}-${crypto.randomUUID().slice(0, 4)}`,
      category_name: category_name.trim(),
      slug,
      description: description?.trim() || 'Gym equipment category.',
      image_url:
        image_url && (image_url.startsWith('/') || image_url.startsWith('https://'))
          ? image_url
          : '/src/assets/images/cat_strength_machines_1796565498488.jpg',
    };
    store.addCategory(cat);
    res.status(201).json({ category: cat });
  });

  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    res.json({ orders: store.getOrders() });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const { order_status } = req.body as { order_status?: OrderStatus };
    if (!order_status || !VALID_ORDER_STATUSES.includes(order_status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    const existing = store.getOrderById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const nextPayment = { ...existing.payment };
    if (order_status === 'Delivered' && existing.payment.method === 'COD') {
      nextPayment.payment_status = 'Paid';
    } else if (order_status === 'Refunded') {
      nextPayment.payment_status = 'Refunded';
    }

    const updated = store.updateOrder(existing.order_id, {
      order_status,
      payment: nextPayment,
    });
    res.json({ order: updated });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Vite middleware in dev / static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(import.meta.dirname || process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NeonFit Gym Store server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NeonFit server:', err);
  process.exit(1);
});
