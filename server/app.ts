import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { calculatePakistanDeliveryQuote } from './pakistanDelivery.ts';
import {
  createPayFastCheckoutSession,
  executeProviderRefund,
  isPayFastConfigured,
  verifyPayFastIpn,
} from './payfast.ts';
import { NeonFitStore, parseBigIntId } from './store.ts';
import {
  getSupabaseServiceKeyRole,
  isSupabaseAdminConfigured,
  SupabaseConfigError,
} from './supabase.ts';
import type {
  AddressInfo,
  CustomerInfo,
  OrderStatus,
  PaymentMethod,
  Product,
  ProvinceCode,
} from '../src/types.ts';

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

const DEV_EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function isRunningOnNetlifyOrProd(): boolean {
  return (
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.NETLIFY) ||
    Boolean(process.env.CONTEXT) ||
    Boolean(process.env.DEPLOY_URL) ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME)
  );
}

function getSessionSecret(): string {
  const configured = (process.env.SESSION_SECRET || '').trim();
  if (configured) return configured;
  if (isRunningOnNetlifyOrProd()) {
    throw new Error('SESSION_SECRET environment variable is required in production/Netlify.');
  }
  return DEV_EPHEMERAL_SECRET;
}

function createAdminToken(): string {
  const secret = getSessionSecret();
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: Date.now() + 1000 * 60 * 60 * 8 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  try {
    const secret = getSessionSecret();
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return false;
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
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function isValidPakistanMobile(mobile: string): boolean {
  return /^(\+92|0)?3\d{9}$/.test(mobile.replace(/[\s-]/g, ''));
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

async function resolveCartLineItems(
  store: NeonFitStore,
  rawItems: unknown
): Promise<{
  ok: boolean;
  lineItems?: { product: Product; quantity: number }[];
  error?: string;
}> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: 'Your cart is empty.' };
  }

  const parsed: { product_id: string; quantity: number }[] = [];
  const seen = new Set<string>();

  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid cart item payload.' };
    const r = raw as { product_id?: unknown; quantity?: unknown };
    if (typeof r.product_id !== 'string' || typeof r.quantity !== 'number') {
      return { ok: false, error: 'Invalid cart item payload.' };
    }
    const cleanId = r.product_id.trim();
    if (!parseBigIntId(cleanId) || !Number.isFinite(r.quantity)) {
      return { ok: false, error: 'Invalid product identifier or quantity.' };
    }
    const quantity = Math.floor(r.quantity);
    if (quantity < 1 || quantity > 50 || seen.has(cleanId)) {
      return { ok: false, error: 'Invalid quantity or duplicate product entry.' };
    }
    seen.add(cleanId);
    parsed.push({ product_id: cleanId, quantity });
  }

  const productMap = await store.getProductsByIds(parsed.map((p) => p.product_id));
  const lineItems: { product: Product; quantity: number }[] = [];

  for (const item of parsed) {
    const product = productMap.get(item.product_id);
    if (!product || !product.active_status) {
      return { ok: false, error: 'One or more products in your cart are unavailable.' };
    }
    if (product.stock_quantity < item.quantity) {
      return { ok: false, error: `Only ${product.stock_quantity} unit(s) available for ${product.name}.` };
    }
    lineItems.push({ product, quantity: item.quantity });
  }

  return { ok: true, lineItems };
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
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

function resolveAppOrigin(req: Request): string {
  if (process.env.APP_URL?.trim()) return process.env.APP_URL.trim();
  if (process.env.URL?.trim()) return process.env.URL.trim();
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

const asyncHandler =
  (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };

export function createApp(): express.Express {
  const app = express();
  const store = new NeonFitStore();
  const api = express.Router();

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false }));

  api.get('/health', (_req, res) => {
    res.json({
      ok: true,
      supabaseConfigured: isSupabaseAdminConfigured(),
      supabaseKeyRole: getSupabaseServiceKeyRole(),
      payfastConfigured: isPayFastConfigured(),
    });
  });

  // Public Catalogue
  api.get(
    '/categories',
    asyncHandler(async (_req, res) => {
      res.json({ categories: await store.getCategories() });
    })
  );

  api.get(
    '/products',
    asyncHandler(async (req, res) => {
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const category = typeof req.query.category === 'string' ? req.query.category : '';
      const minPrice = Number(req.query.minPrice);
      const maxPrice = Number(req.query.maxPrice);
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';

      let products = await store.getProducts(false);
      if (category && category !== 'all') products = products.filter((p) => p.category_id === category);
      if (search) {
        products = products.filter(
          (p) =>
            p.name.toLowerCase().includes(search) ||
            p.short_description.toLowerCase().includes(search) ||
            p.sku.toLowerCase().includes(search)
        );
      }
      if (!Number.isNaN(minPrice) && minPrice > 0) products = products.filter((p) => p.price_pkr >= minPrice);
      if (!Number.isNaN(maxPrice) && maxPrice > 0) products = products.filter((p) => p.price_pkr <= maxPrice);

      if (sort === 'price_asc') products = [...products].sort((a, b) => a.price_pkr - b.price_pkr);
      else if (sort === 'price_desc') products = [...products].sort((a, b) => b.price_pkr - a.price_pkr);
      else products = [...products].sort((a, b) => Number(b.featured) - Number(a.featured));

      res.json({ products });
    })
  );

  api.get(
    '/products/:id',
    asyncHandler(async (req, res) => {
      const prod = await store.getProductById(req.params.id);
      if (!prod || !prod.active_status) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: prod });
    })
  );

  // Delivery Quote
  api.post(
    '/delivery/quote',
    asyncHandler(async (req, res) => {
      const { province, city, items } = req.body as {
        province?: ProvinceCode;
        city?: string;
        items?: unknown;
      };
      if (!province || !VALID_PROVINCES.includes(province)) {
        res.status(400).json({ error: 'Valid Pakistan province/territory is required.' });
        return;
      }
      const resolved = await resolveCartLineItems(store, items);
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
    })
  );

  // Checkout & Order Creation
  api.post(
    '/orders/checkout',
    asyncHandler(async (req, res) => {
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

      const resolved = await resolveCartLineItems(store, items);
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

      const created = await store.createCheckoutOrder({
        customer: customer!,
        address: address!,
        payment_method,
        items: resolved.lineItems.map((li) => ({
          product_id: li.product.product_id,
          quantity: li.quantity,
        })),
      });

      if (!created.ok || !created.order) {
        res.status(created.conflict ? 409 : 400).json({ error: created.error || 'Checkout failed.' });
        return;
      }

      if (payment_method === 'COD') {
        res.status(201).json({ requires_gateway: false, order: created.order });
        return;
      }

      if (isPayFastConfigured()) {
        const pf = await createPayFastCheckoutSession({
          orderReference: created.order.order_reference,
          gatewaySessionId: created.gateway_session_id!,
          amountPkr: created.order.total_pkr,
          customerEmail: created.order.customer.email,
          customerMobile: created.order.customer.mobile,
          customerName: created.order.customer.full_name,
          itemName: created.order.items.map((i) => `${i.quantity}x ${i.product_name}`).join(', '),
          appOrigin: resolveAppOrigin(req),
        });
        res.status(201).json({
          requires_gateway: true,
          gateway_mode: 'payfast_redirect',
          gateway_session_id: created.gateway_session_id,
          redirect_url: pf.redirect_url,
          form_fields: pf.form_fields,
          order: created.order,
        });
        return;
      }

      res.status(201).json({
        requires_gateway: true,
        gateway_mode: 'sandbox_modal',
        gateway_session_id: created.gateway_session_id,
        order: created.order,
      });
    })
  );

  // PayFast Pakistan Server-to-Server IPN Endpoint
  api.post(
    '/payments/payfast/ipn',
    asyncHandler(async (req, res) => {
      if (!isPayFastConfigured()) {
        res.status(503).json({ error: 'PayFast merchant configuration missing on server.' });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const basketId = String(body.basket_id ?? body.BASKET_ID ?? '').trim();
      if (!basketId) {
        res.status(400).json({ error: 'Missing basket_id.' });
        return;
      }

      const session = await store.getGatewaySessionByOrderReference(basketId);
      if (!session) {
        res.status(404).json({ error: 'Gateway session not found for order.' });
        return;
      }

      const verification = verifyPayFastIpn(body, session.amount_pkr);
      if (!verification.validSignature) {
        res.status(403).json({ error: verification.errorReason || 'Invalid IPN signature.' });
        return;
      }

      const finalized = await store.finalizeGatewayPayment({
        gateway_session_id: session.session_id,
        outcome: verification.outcome,
        provider_txn_ref: verification.providerTxnRef,
        card_last4: verification.cardLast4,
        card_brand: verification.cardBrand,
      });

      if (finalized.requires_refund && finalized.reconciliation_id && finalized.idempotency_key) {
        const refundResult = await executeProviderRefund({
          idempotencyKey: finalized.idempotency_key,
          orderReference: finalized.order_reference || session.order_reference,
          providerTxnRef: finalized.provider_txn_ref || verification.providerTxnRef,
          amountPkr: finalized.amount_pkr || session.amount_pkr,
          reason: finalized.error || 'Inventory stock unavailable at PayFast IPN capture time.',
        });

        if (refundResult.succeeded) {
          await store.markReconciliationRefunded({
            reconciliation_id: finalized.reconciliation_id,
            provider_refund_ref: refundResult.providerRefundRef,
            notes: `Automated PayFast refund succeeded after ${refundResult.attempts} attempt(s).`,
          });
        } else if (refundResult.configured) {
          await store.recordReconciliationAttempt(
            finalized.reconciliation_id,
            'AUTO_REFUND_FAILED',
            refundResult.error || 'Automated refund failed.'
          );
        }

        res.status(200).json({
          received: true,
          reconciliation_id: finalized.reconciliation_id,
          refund_status: refundResult.succeeded
            ? 'REFUNDED'
            : refundResult.configured
              ? 'AUTO_REFUND_FAILED'
              : 'PENDING_REFUND',
        });
        return;
      }

      res.status(200).json({ received: true, ok: finalized.ok, idempotent: Boolean(finalized.idempotent) });
    })
  );

  // Local Sandbox Modal Callback ONLY (strictly disabled in Netlify/production or live PayFast mode)
  api.post(
    '/payments/gateway-complete',
    asyncHandler(async (req, res) => {
      const demoAllowed =
        !isRunningOnNetlifyOrProd() &&
        !isPayFastConfigured() &&
        process.env.ALLOW_DEMO_PAYMENT_SIMULATION === 'true';

      if (!demoAllowed) {
        res.status(403).json({
          error:
            'Direct browser payment authorization is disabled. Payments must be verified via PayFast IPN.',
        });
        return;
      }

      const { gateway_session_id, outcome, card_last4, card_brand } = req.body as {
        gateway_session_id?: string;
        outcome?: 'AUTHORIZED' | 'DECLINED' | 'CANCELLED';
        card_last4?: string;
        card_brand?: string;
      };

      if (!gateway_session_id || !['AUTHORIZED', 'DECLINED', 'CANCELLED'].includes(outcome || '')) {
        res.status(400).json({ error: 'Invalid gateway_session_id or outcome.' });
        return;
      }

      const safeLast4 =
        typeof card_last4 === 'string' && /^\d{4}$/.test(card_last4) ? card_last4 : undefined;
      const safeBrand =
        typeof card_brand === 'string' && ['Visa', 'Mastercard', 'PayPak', 'UnionPay'].includes(card_brand)
          ? card_brand
          : undefined;

      const providerTxnRef =
        outcome === 'AUTHORIZED' ? `DEMO-PF-${crypto.randomUUID()}` : undefined;

      const finalized = await store.finalizeGatewayPayment({
        gateway_session_id,
        outcome: outcome!,
        provider_txn_ref: providerTxnRef,
        card_last4: safeLast4,
        card_brand: safeBrand,
      });

      if (finalized.requires_refund) {
        res.status(409).json({
          error: finalized.error || 'Stock unavailable; payment flagged for refund reconciliation.',
          reconciliation_id: finalized.reconciliation_id,
          order: finalized.order,
        });
        return;
      }

      if (!finalized.ok) {
        res.status(finalized.order ? 402 : 404).json({
          success: false,
          error: finalized.error || 'Payment was declined or cancelled.',
          order: finalized.order,
        });
        return;
      }

      res.json({ success: true, order: finalized.order });
    })
  );

  // Order Confirmation / Lookup
  api.get(
    '/orders/:reference',
    asyncHandler(async (req, res) => {
      const order = await store.getOrderById(req.params.reference);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ order });
    })
  );

  // Support Inquiry
  api.post(
    '/support/inquiry',
    asyncHandler(async (req, res) => {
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
      const inquiry = await store.addInquiry({
        inquiry_id: `inq_${crypto.randomUUID()}`,
        name: name.trim(),
        mobile: mobile.trim(),
        email: typeof email === 'string' ? email.trim() : '',
        topic: typeof topic === 'string' && topic.trim() ? topic.trim() : 'General Support',
        message: message.trim(),
        created_at: new Date().toISOString(),
      });
      res.status(201).json({ inquiry });
    })
  );

  // Admin Auth
  api.get(
    '/admin/status',
    asyncHandler(async (_req, res) => {
      const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
      const savedCred = await store.getAdminCredential();
      res.json({ needsSetup: !envPasscode && !savedCred, envConfigured: Boolean(envPasscode) });
    })
  );

  api.post(
    '/admin/setup',
    asyncHandler(async (req, res) => {
      const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
      if (envPasscode || (await store.getAdminCredential())) {
        res.status(403).json({ error: 'Admin passcode is already configured.' });
        return;
      }
      const { passcode } = req.body as { passcode?: string };
      if (typeof passcode !== 'string' || passcode.trim().length < 8) {
        res.status(400).json({ error: 'Admin passcode must be at least 8 characters.' });
        return;
      }
      const { salt, hash } = hashPasscode(passcode.trim());
      await store.setAdminCredential({ salt, hash, created_at: new Date().toISOString() });
      res.status(201).json({ token: createAdminToken() });
    })
  );

  api.post(
    '/admin/login',
    asyncHandler(async (req, res) => {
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
      const saved = await store.getAdminCredential();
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
    })
  );

  // Admin Protected Operations
  api.get(
    '/admin/products',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const [products, categories] = await Promise.all([
        store.getProducts(true),
        store.getCategories(),
      ]);
      res.json({ products, categories });
    })
  );

  api.post(
    '/admin/products',
    requireAdmin,
    asyncHandler(async (req, res) => {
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
      const categories = await store.getCategories();
      const category = categories.find((c) => c.category_id === body.category_id) || categories[0];
      if (!category) {
        res.status(400).json({ error: 'Create a category before adding products.' });
        return;
      }

      const safeImages =
        Array.isArray(body.images) && body.images.length > 0 && body.images[0]
          ? body.images.filter((u) => typeof u === 'string' && (u.startsWith('/') || u.startsWith('https://')))
          : [category.image_url];

      const created = await store.addProduct({
        name: body.name.trim(),
        category_id: category.category_id,
        short_description:
          body.short_description?.trim() ||
          body.description?.trim().slice(0, 90) ||
          'Commercial-grade gym equipment.',
        description:
          body.description?.trim() ||
          body.short_description?.trim() ||
          'Heavy-duty fitness equipment engineered for Pakistan home and commercial gyms.',
        price_pkr: Math.round(body.price_pkr),
        stock_quantity: Math.floor(body.stock_quantity),
        sku: body.sku?.trim().toUpperCase() || `NF-CUS-${crypto.randomInt(1000, 9999)}`,
        images: safeImages.length > 0 ? safeImages : [category.image_url],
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
      });

      res.status(201).json({ product: created });
    })
  );

  api.patch(
    '/admin/products/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const existing = await store.getProductById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      const body = req.body as Partial<Product>;
      const patch: Partial<Product> = {};
      if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim();
      if (typeof body.category_id === 'string' && parseBigIntId(body.category_id)) {
        patch.category_id = body.category_id.trim();
      }
      if (typeof body.short_description === 'string') patch.short_description = body.short_description.trim();
      if (typeof body.description === 'string') patch.description = body.description.trim();
      if (typeof body.price_pkr === 'number' && body.price_pkr > 0) patch.price_pkr = Math.round(body.price_pkr);
      if (typeof body.stock_quantity === 'number' && body.stock_quantity >= 0) {
        patch.stock_quantity = Math.floor(body.stock_quantity);
      }
      if (typeof body.sku === 'string' && body.sku.trim()) patch.sku = body.sku.trim().toUpperCase();
      if (typeof body.warranty === 'string') patch.warranty = body.warranty.trim();
      if (typeof body.heavy_freight === 'boolean') patch.heavy_freight = body.heavy_freight;
      if (typeof body.featured === 'boolean') patch.featured = body.featured;
      if (typeof body.active_status === 'boolean') patch.active_status = body.active_status;
      if (Array.isArray(body.images) && body.images.length > 0) {
        const safe = body.images.filter(
          (u) => typeof u === 'string' && (u.startsWith('/') || u.startsWith('https://'))
        );
        if (safe.length > 0) patch.images = safe;
      }
      if (body.specifications) {
        patch.specifications = { ...existing.specifications, ...body.specifications };
      }

      const updated = await store.updateProduct(req.params.id, patch);
      res.json({ product: updated });
    })
  );

  api.post(
    '/admin/categories',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { category_name, description, image_url } = req.body as {
        category_name?: string;
        description?: string;
        image_url?: string;
      };
      if (!category_name || category_name.trim().length < 2) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      const slug = category_name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const created = await store.addCategory({
        name: category_name.trim(),
        slug: `${slug}-${crypto.randomUUID().slice(0, 4)}`,
        description: description?.trim() || 'Gym equipment category.',
        image_url:
          image_url && (image_url.startsWith('/') || image_url.startsWith('https://'))
            ? image_url
            : '/src/assets/images/cat_strength_machines_1796565498488.jpg',
      });
      res.status(201).json({ category: created });
    })
  );

  api.get(
    '/admin/orders',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      res.json({ orders: await store.getOrders() });
    })
  );

  api.patch(
    '/admin/orders/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { order_status } = req.body as { order_status?: OrderStatus };
      if (!order_status || !VALID_ORDER_STATUSES.includes(order_status)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      const existing = await store.getOrderById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      let nextPaymentStatus = existing.payment.payment_status;
      if (order_status === 'Delivered' && existing.payment.method === 'COD') nextPaymentStatus = 'Paid';
      else if (order_status === 'Refunded') nextPaymentStatus = 'Refunded';

      const updated = await store.updateOrderStatus(existing.order_id, order_status, nextPaymentStatus);
      res.json({ order: updated });
    })
  );

  // Admin Refund Reconciliation Endpoints
  api.get(
    '/admin/reconciliations',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      res.json({ reconciliations: await store.getReconciliations() });
    })
  );

  api.post(
    '/admin/reconciliations/:id/retry',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const rec = await store.getReconciliationById(req.params.id);
      if (!rec) {
        res.status(404).json({ error: 'Reconciliation record not found.' });
        return;
      }
      if (rec.status === 'REFUNDED') {
        res.json({ ok: true, already_refunded: true, reconciliation: rec });
        return;
      }
      const order = await store.getOrderById(rec.order_id);
      const refundResult = await executeProviderRefund({
        idempotencyKey: rec.idempotency_key,
        orderReference: order?.order_reference || rec.order_id,
        providerTxnRef: rec.provider_txn_ref,
        amountPkr: Number(rec.amount_pkr),
        reason: rec.reason,
      });

      if (refundResult.succeeded) {
        await store.markReconciliationRefunded({
          reconciliation_id: rec.reconciliation_id,
          provider_refund_ref: refundResult.providerRefundRef,
          notes: `Admin-triggered automated refund succeeded (${refundResult.attempts} attempt(s)).`,
        });
        res.json({ ok: true, reconciliation: await store.getReconciliationById(rec.reconciliation_id) });
        return;
      }

      if (refundResult.configured) {
        await store.recordReconciliationAttempt(
          rec.reconciliation_id,
          'AUTO_REFUND_FAILED',
          refundResult.error || 'Refund retry failed.'
        );
      }

      res.status(refundResult.configured ? 502 : 400).json({
        ok: false,
        error: refundResult.error,
        reconciliation: await store.getReconciliationById(rec.reconciliation_id),
      });
    })
  );

  api.patch(
    '/admin/reconciliations/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { provider_refund_ref, notes } = req.body as {
        provider_refund_ref?: string;
        notes?: string;
      };
      if (!provider_refund_ref || provider_refund_ref.trim().length < 3) {
        res.status(400).json({ error: 'PayFast portal refund/void reference is required.' });
        return;
      }
      const result = await store.markReconciliationRefunded({
        reconciliation_id: req.params.id,
        provider_refund_ref: provider_refund_ref.trim(),
        notes: notes?.trim(),
      });
      if (!result.ok) {
        res.status(404).json({ error: result.error || 'Reconciliation record not found.' });
        return;
      }
      res.json({ ok: true, reconciliation: await store.getReconciliationById(req.params.id) });
    })
  );

  api.use((_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use('/api', api);
  app.use('/.netlify/functions/api', api);

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SupabaseConfigError) {
      res.status(503).json({
        error: err.message,
        code: 'SUPABASE_NOT_CONFIGURED',
      });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Internal server error.';
    if (msg.toLowerCase().includes('permission denied for ')) {
      res.status(503).json({
        error: `${msg}. Run GRANT USAGE ON SCHEMA public TO service_role, anon, authenticated; GRANT ALL ON TABLE public.categories, public.products TO service_role; GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role; in Supabase SQL Editor.`,
        code: 'SUPABASE_PERMISSION_DENIED',
      });
      return;
    }
    if (msg.includes('SESSION_SECRET')) {
      res.status(503).json({ error: msg, code: 'CONFIGURATION_REQUIRED' });
      return;
    }
    console.error('NeonFit API error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
