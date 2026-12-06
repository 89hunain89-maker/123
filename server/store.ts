import { getSupabaseAdmin } from './supabase.ts';
import type {
  AddressInfo,
  Category,
  CustomerInfo,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductSpecifications,
  ProvinceCode,
  SupportInquiry,
} from '../src/types.ts';

export interface AdminCredential {
  salt: string;
  hash: string;
  created_at: string;
}

export interface PaymentReconciliationRecord {
  reconciliation_id: string;
  order_id: string;
  payment_id: string;
  gateway_session_id: string;
  provider: string;
  provider_txn_ref: string;
  amount_pkr: number;
  reason: string;
  status: 'PENDING_REFUND' | 'AUTO_REFUND_FAILED' | 'REFUNDED';
  idempotency_key: string;
  retry_count: number;
  last_error?: string;
  next_retry_at?: string;
  provider_refund_ref?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  resolved_at?: string;
}

export interface GatewaySessionLookup {
  session_id: string;
  order_id: string;
  amount_pkr: number;
  status: string;
  order_reference: string;
}

interface DbCategoryRow {
  id: number | string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  created_at?: string;
}

interface DbProductRow {
  id: number | string;
  name: string;
  description: string | null;
  price: number | string;
  image_url: string | null;
  category_id: number | string | null;
  stock: number;
  is_active: boolean | null;
  short_description: string | null;
  sku: string | null;
  images: unknown;
  visual_key: string | null;
  specifications: unknown;
  warranty: string | null;
  heavy_freight: boolean | null;
  featured: boolean | null;
}

export function parseBigIntId(raw: string): number | null {
  const s = raw.trim();
  if (!/^[1-9]\d{0,17}$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function mapCategory(row: DbCategoryRow): Category {
  return {
    category_id: String(row.id),
    category_name: row.name,
    slug: row.slug,
    description: row.description || 'Gym equipment category.',
    image_url:
      row.image_url || '/src/assets/images/cat_strength_machines_1796565498488.jpg',
  };
}

function mapProduct(row: DbProductRow): Product {
  const rawImgs = Array.isArray(row.images)
    ? row.images.filter((u): u is string => typeof u === 'string' && u.length > 0)
    : [];
  const images =
    rawImgs.length > 0
      ? rawImgs
      : row.image_url
        ? [row.image_url]
        : ['/src/assets/images/cat_strength_machines_1796565498488.jpg'];

  const rawSpec =
    row.specifications && typeof row.specifications === 'object'
      ? (row.specifications as Partial<ProductSpecifications>)
      : {};

  return {
    product_id: String(row.id),
    name: row.name,
    category_id: row.category_id !== null ? String(row.category_id) : '',
    short_description:
      row.short_description && row.short_description.trim()
        ? row.short_description
        : (row.description || '').slice(0, 90),
    description: row.description || '',
    price_pkr: Math.round(Number(row.price) || 0),
    stock_quantity: Number(row.stock) || 0,
    sku: row.sku || `NF-ITEM-${row.id}`,
    images,
    visual_key: row.visual_key || 'custom_equipment',
    specifications: {
      weight: rawSpec.weight || 'Standard commercial spec',
      dimensions: rawSpec.dimensions || 'Standard footprint',
      material: rawSpec.material || 'Powder-coated steel / rubber',
      usage_tier: rawSpec.usage_tier || 'Home & Commercial Gym',
      freight_note: rawSpec.freight_note,
    },
    warranty: row.warranty || '1-year manufacturer warranty',
    heavy_freight: Boolean(row.heavy_freight),
    featured: Boolean(row.featured),
    active_status: row.is_active !== false,
  };
}

function mapOrder(row: Record<string, unknown>): Order {
  const rawItems = Array.isArray(row.order_items) ? (row.order_items as Record<string, unknown>[]) : [];
  const rawPayments = Array.isArray(row.payments)
    ? (row.payments as Record<string, unknown>[])
    : row.payments && typeof row.payments === 'object'
      ? [row.payments as Record<string, unknown>]
      : [];
  const pay = rawPayments[0] || {};

  const items: OrderItem[] = rawItems.map((it) => ({
    order_item_id: String(it.order_item_id),
    order_id: String(it.order_id),
    product_id: String(it.product_id),
    product_name: String(it.product_name),
    sku: String(it.sku),
    quantity: Number(it.quantity),
    unit_price_pkr: Number(it.unit_price_pkr),
    line_total: Number(it.line_total),
  }));

  return {
    order_id: String(row.order_id),
    order_reference: String(row.order_reference),
    customer: {
      full_name: String(row.customer_name),
      mobile: String(row.customer_mobile),
      email: row.customer_email ? String(row.customer_email) : undefined,
    },
    address: {
      province: String(row.province) as ProvinceCode,
      city: String(row.city),
      area: String(row.area),
      street_address: String(row.street_address),
      postal_code: row.postal_code ? String(row.postal_code) : undefined,
      delivery_notes: row.delivery_notes ? String(row.delivery_notes) : undefined,
    },
    items,
    subtotal_pkr: Number(row.subtotal_pkr),
    delivery_fee_pkr: Number(row.delivery_fee_pkr),
    total_pkr: Number(row.total_pkr),
    delivery_estimate: String(row.delivery_estimate),
    courier_name: String(row.courier_name),
    freight_note: row.freight_note ? String(row.freight_note) : undefined,
    order_status: String(row.order_status) as OrderStatus,
    payment: {
      payment_id: String(pay.payment_id || ''),
      order_id: String(pay.order_id || row.order_id),
      provider: String(pay.provider || ''),
      method: String(pay.method || 'COD') as PaymentMethod,
      transaction_reference: String(pay.transaction_reference || ''),
      amount_pkr: Number(pay.amount_pkr || row.total_pkr),
      payment_status: String(pay.payment_status || 'Pending') as PaymentStatus,
      card_last4: pay.card_last4 ? String(pay.card_last4) : undefined,
      card_brand: pay.card_brand ? String(pay.card_brand) : undefined,
      created_at: String(pay.created_at || row.created_at),
    },
    created_at: String(row.created_at),
  };
}

export class NeonFitStore {
  public async getCategories(): Promise<Category[]> {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('categories')
      .select('id, name, slug, description, image_url, created_at')
      .order('id', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map((r) => mapCategory(r as DbCategoryRow));
  }

  public async addCategory(input: {
    name: string;
    slug: string;
    description: string;
    image_url: string;
  }): Promise<Category> {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('categories')
      .insert({
        name: input.name,
        slug: input.slug,
        description: input.description,
        image_url: input.image_url,
      })
      .select('id, name, slug, description, image_url, created_at')
      .single();
    if (error) throw new Error(error.message);
    return mapCategory(data as DbCategoryRow);
  }

  public async getProducts(includeArchived = false): Promise<Product[]> {
    const db = getSupabaseAdmin();
    let query = db
      .from('products')
      .select(
        'id, name, description, price, image_url, category_id, stock, is_active, short_description, sku, images, visual_key, specifications, warranty, heavy_freight, featured'
      )
      .order('id', { ascending: false });

    if (!includeArchived) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []).map((r) => mapProduct(r as DbProductRow));
  }

  public async getProductById(id: string): Promise<Product | undefined> {
    const numericId = parseBigIntId(id);
    if (!numericId) return undefined;
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('products')
      .select(
        'id, name, description, price, image_url, category_id, stock, is_active, short_description, sku, images, visual_key, specifications, warranty, heavy_freight, featured'
      )
      .eq('id', numericId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapProduct(data as DbProductRow) : undefined;
  }

  public async getProductsByIds(ids: string[]): Promise<Map<string, Product>> {
    const parsed = Array.from(new Set(ids.map(parseBigIntId).filter((x): x is number => x !== null)));
    const map = new Map<string, Product>();
    if (parsed.length === 0) return map;
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('products')
      .select(
        'id, name, description, price, image_url, category_id, stock, is_active, short_description, sku, images, visual_key, specifications, warranty, heavy_freight, featured'
      )
      .in('id', parsed);
    if (error) throw new Error(error.message);
    for (const row of data || []) {
      const p = mapProduct(row as DbProductRow);
      map.set(p.product_id, p);
    }
    return map;
  }

  public async addProduct(input: Omit<Product, 'product_id'>): Promise<Product> {
    const categoryIdNum = parseBigIntId(input.category_id);
    if (!categoryIdNum) throw new Error('Invalid category_id.');
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('products')
      .insert({
        name: input.name,
        category_id: categoryIdNum,
        short_description: input.short_description,
        description: input.description,
        price: input.price_pkr,
        stock: input.stock_quantity,
        sku: input.sku,
        image_url: input.images[0] || null,
        images: input.images,
        visual_key: input.visual_key,
        specifications: input.specifications,
        warranty: input.warranty,
        heavy_freight: input.heavy_freight,
        featured: input.featured,
        is_active: input.active_status,
      })
      .select(
        'id, name, description, price, image_url, category_id, stock, is_active, short_description, sku, images, visual_key, specifications, warranty, heavy_freight, featured'
      )
      .single();
    if (error) throw new Error(error.message);
    return mapProduct(data as DbProductRow);
  }

  public async updateProduct(id: string, patch: Partial<Product>): Promise<Product | null> {
    const numericId = parseBigIntId(id);
    if (!numericId) return null;

    const updateObj: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.name !== undefined) updateObj.name = patch.name;
    if (patch.category_id !== undefined) {
      const catNum = parseBigIntId(patch.category_id);
      if (!catNum) throw new Error('Invalid category_id.');
      updateObj.category_id = catNum;
    }
    if (patch.short_description !== undefined) updateObj.short_description = patch.short_description;
    if (patch.description !== undefined) updateObj.description = patch.description;
    if (patch.price_pkr !== undefined) updateObj.price = patch.price_pkr;
    if (patch.stock_quantity !== undefined) updateObj.stock = patch.stock_quantity;
    if (patch.sku !== undefined) updateObj.sku = patch.sku;
    if (patch.images !== undefined) {
      updateObj.images = patch.images;
      if (patch.images[0]) updateObj.image_url = patch.images[0];
    }
    if (patch.specifications !== undefined) updateObj.specifications = patch.specifications;
    if (patch.warranty !== undefined) updateObj.warranty = patch.warranty;
    if (patch.heavy_freight !== undefined) updateObj.heavy_freight = patch.heavy_freight;
    if (patch.featured !== undefined) updateObj.featured = patch.featured;
    if (patch.active_status !== undefined) updateObj.is_active = patch.active_status;

    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('products')
      .update(updateObj)
      .eq('id', numericId)
      .select(
        'id, name, description, price, image_url, category_id, stock, is_active, short_description, sku, images, visual_key, specifications, warranty, heavy_freight, featured'
      )
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapProduct(data as DbProductRow) : null;
  }

  public async createCheckoutOrder(params: {
    customer: CustomerInfo;
    address: AddressInfo;
    payment_method: PaymentMethod;
    items: { product_id: string; quantity: number }[];
  }): Promise<{
    ok: boolean;
    order?: Order;
    gateway_session_id?: string;
    error?: string;
    conflict?: boolean;
  }> {
    const db = getSupabaseAdmin();
    const { data, error } = await db.rpc('create_checkout_order', {
      p_customer_name: params.customer.full_name.trim(),
      p_customer_mobile: params.customer.mobile.trim(),
      p_customer_email: params.customer.email?.trim() || null,
      p_province: params.address.province,
      p_city: params.address.city.trim(),
      p_area: params.address.area.trim(),
      p_street_address: params.address.street_address.trim(),
      p_postal_code: params.address.postal_code?.trim() || null,
      p_delivery_notes: params.address.delivery_notes?.trim() || null,
      p_payment_method: params.payment_method,
      p_items: params.items,
      p_order_ref_prefix: null,
    });

    if (error) {
      const isConflict = error.code === '40001' || error.message.includes('CONCURRENT_STOCK_CONFLICT');
      return { ok: false, conflict: isConflict, error: error.message };
    }

    const res = data as {
      ok?: boolean;
      order_id?: string;
      gateway_session_id?: string | null;
      error?: string;
    };

    if (!res?.ok || !res.order_id) {
      return { ok: false, error: res?.error || 'Unable to create order.' };
    }

    const order = await this.getOrderById(res.order_id);
    if (!order) return { ok: false, error: 'Order created but could not be reloaded.' };
    return {
      ok: true,
      order,
      gateway_session_id: res.gateway_session_id || undefined,
    };
  }

  public async getGatewaySessionByOrderReference(ref: string): Promise<GatewaySessionLookup | null> {
    const db = getSupabaseAdmin();
    const { data: ord, error: ordErr } = await db
      .from('orders')
      .select('order_id, order_reference')
      .eq('order_reference', ref.trim())
      .maybeSingle();
    if (ordErr) throw new Error(ordErr.message);
    if (!ord) return null;

    const { data: sess, error: sessErr } = await db
      .from('gateway_sessions')
      .select('session_id, order_id, amount_pkr, status')
      .eq('order_id', ord.order_id)
      .maybeSingle();
    if (sessErr) throw new Error(sessErr.message);
    if (!sess) return null;

    return {
      session_id: String(sess.session_id),
      order_id: String(sess.order_id),
      amount_pkr: Number(sess.amount_pkr),
      status: String(sess.status),
      order_reference: String(ord.order_reference),
    };
  }

  public async finalizeGatewayPayment(params: {
    gateway_session_id: string;
    outcome: 'AUTHORIZED' | 'DECLINED' | 'CANCELLED';
    provider_txn_ref?: string;
    card_last4?: string;
    card_brand?: string;
  }): Promise<{
    ok: boolean;
    idempotent?: boolean;
    requires_refund?: boolean;
    reconciliation_id?: string;
    idempotency_key?: string;
    provider_txn_ref?: string;
    amount_pkr?: number;
    order_reference?: string;
    order?: Order;
    error?: string;
  }> {
    const db = getSupabaseAdmin();
    const { data, error } = await db.rpc('finalize_gateway_payment', {
      p_gateway_session_id: params.gateway_session_id,
      p_outcome: params.outcome,
      p_provider_txn_ref: params.provider_txn_ref || null,
      p_card_last4: params.card_last4 || null,
      p_card_brand: params.card_brand || null,
    });

    if (error) return { ok: false, error: error.message };
    const res = data as {
      ok?: boolean;
      idempotent?: boolean;
      requires_refund?: boolean;
      reconciliation_id?: string;
      idempotency_key?: string;
      provider_txn_ref?: string;
      amount_pkr?: number;
      order_reference?: string;
      order_id?: string;
      error?: string;
    };

    const order = res.order_id ? await this.getOrderById(res.order_id) : undefined;
    return {
      ok: Boolean(res.ok),
      idempotent: res.idempotent,
      requires_refund: res.requires_refund,
      reconciliation_id: res.reconciliation_id,
      idempotency_key: res.idempotency_key,
      provider_txn_ref: res.provider_txn_ref,
      amount_pkr: res.amount_pkr ? Number(res.amount_pkr) : undefined,
      order_reference: res.order_reference,
      order,
      error: res.error,
    };
  }

  public async getOrders(): Promise<Order[]> {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('orders')
      .select('*, order_items(*), payments(*)')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map((r) => mapOrder(r as Record<string, unknown>));
  }

  public async getOrderById(idOrRef: string): Promise<Order | undefined> {
    const clean = idOrRef.trim();
    if (!/^[A-Za-z0-9_-]{3,80}$/.test(clean)) return undefined;
    const db = getSupabaseAdmin();
    const col = clean.startsWith('ord_') ? 'order_id' : 'order_reference';
    const { data, error } = await db
      .from('orders')
      .select('*, order_items(*), payments(*)')
      .eq(col, clean)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapOrder(data as Record<string, unknown>) : undefined;
  }

  public async updateOrderStatus(
    orderId: string,
    orderStatus: OrderStatus,
    paymentStatus?: PaymentStatus
  ): Promise<Order | null> {
    const existing = await this.getOrderById(orderId);
    if (!existing) return null;
    const now = new Date().toISOString();
    const db = getSupabaseAdmin();

    const { error: oErr } = await db
      .from('orders')
      .update({ order_status: orderStatus, updated_at: now })
      .eq('order_id', existing.order_id);
    if (oErr) throw new Error(oErr.message);

    if (paymentStatus && paymentStatus !== existing.payment.payment_status) {
      const { error: pErr } = await db
        .from('payments')
        .update({ payment_status: paymentStatus, updated_at: now })
        .eq('order_id', existing.order_id);
      if (pErr) throw new Error(pErr.message);
    }

    if (orderStatus === 'Refunded') {
      await db.rpc('mark_reconciliation_refunded', {
        p_reconciliation_id: null,
        p_order_id: existing.order_id,
        p_provider_refund_ref: null,
        p_notes: 'Marked Refunded by admin order status update.',
      });
    }

    return (await this.getOrderById(existing.order_id)) || null;
  }

  public async getReconciliations(): Promise<PaymentReconciliationRecord[]> {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('payment_reconciliations')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []) as PaymentReconciliationRecord[];
  }

  public async getReconciliationById(id: string): Promise<PaymentReconciliationRecord | null> {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('payment_reconciliations')
      .select('*')
      .eq('reconciliation_id', id.trim())
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as PaymentReconciliationRecord) || null;
  }

  public async recordReconciliationAttempt(
    reconciliationId: string,
    status: 'PENDING_REFUND' | 'AUTO_REFUND_FAILED',
    errorMsg: string
  ): Promise<void> {
    const db = getSupabaseAdmin();
    const nextRetry = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    await db.rpc('record_reconciliation_attempt', {
      p_reconciliation_id: reconciliationId,
      p_status: status,
      p_error: errorMsg,
      p_next_retry_at: nextRetry,
    });
  }

  public async markReconciliationRefunded(params: {
    reconciliation_id: string;
    provider_refund_ref?: string;
    notes?: string;
  }): Promise<{ ok: boolean; error?: string }> {
    const db = getSupabaseAdmin();
    const { data, error } = await db.rpc('mark_reconciliation_refunded', {
      p_reconciliation_id: params.reconciliation_id,
      p_order_id: null,
      p_provider_refund_ref: params.provider_refund_ref || null,
      p_notes: params.notes || null,
    });
    if (error) return { ok: false, error: error.message };
    const res = data as { ok?: boolean; error?: string };
    return { ok: Boolean(res?.ok), error: res?.error };
  }

  public async addInquiry(inquiry: SupportInquiry): Promise<SupportInquiry> {
    const db = getSupabaseAdmin();
    const { error } = await db.from('support_inquiries').insert(inquiry);
    if (error) throw new Error(error.message);
    return inquiry;
  }

  public async getAdminCredential(): Promise<AdminCredential | null> {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('admin_settings')
      .select('passcode_salt, passcode_hash, created_at')
      .eq('id', 1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    return {
      salt: String(data.passcode_salt),
      hash: String(data.passcode_hash),
      created_at: String(data.created_at),
    };
  }

  public async setAdminCredential(cred: AdminCredential): Promise<void> {
    const db = getSupabaseAdmin();
    const { error } = await db.from('admin_settings').upsert({
      id: 1,
      passcode_salt: cred.salt,
      passcode_hash: cred.hash,
      created_at: cred.created_at,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
  }
}
