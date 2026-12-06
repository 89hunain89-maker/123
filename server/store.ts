import fs from 'fs';
import path from 'path';
import { SEED_CATEGORIES, SEED_PRODUCTS } from '../src/data/catalogSeed.ts';
import type { Category, Order, Product, SupportInquiry } from '../src/types.ts';

export interface AdminCredential {
  salt: string;
  hash: string;
  created_at: string;
}

export interface PendingGatewaySession {
  session_id: string;
  order_id: string;
  amount_pkr: number;
  created_at: string;
}

export interface StoreData {
  seedVersion?: number;
  categories: Category[];
  products: Product[];
  orders: Order[];
  inquiries: SupportInquiry[];
  adminCredential: AdminCredential | null;
  orderCounter: number;
}

const CURRENT_SEED_VERSION = 2;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

export class NeonFitStore {
  private data: StoreData;
  public pendingSessions: Map<string, PendingGatewaySession> = new Map();

  constructor() {
    this.data = this.loadOrSeed();
  }

  private loadOrSeed(): StoreData {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<StoreData>;
        if (
          parsed &&
          Array.isArray(parsed.products) &&
          parsed.products.length > 0 &&
          Array.isArray(parsed.categories) &&
          parsed.categories.length > 0
        ) {
          // Upgrade seed images on existing seeded products when seedVersion bumps
          const seedMap = new Map(SEED_PRODUCTS.map((p) => [p.product_id, p]));
          const upgradedProducts =
            (parsed.seedVersion ?? 1) < CURRENT_SEED_VERSION
              ? parsed.products.map((p) => {
                  const freshSeed = seedMap.get(p.product_id);
                  return freshSeed ? { ...p, images: freshSeed.images } : p;
                })
              : parsed.products;

          const data: StoreData = {
            seedVersion: CURRENT_SEED_VERSION,
            categories: parsed.categories,
            products: upgradedProducts,
            orders: Array.isArray(parsed.orders) ? parsed.orders : [],
            inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
            adminCredential: parsed.adminCredential ?? null,
            orderCounter: typeof parsed.orderCounter === 'number' ? parsed.orderCounter : 1041,
          };

          if ((parsed.seedVersion ?? 1) < CURRENT_SEED_VERSION) {
            this.save(data);
          }
          return data;
        }
      }
    } catch {
      // Fall back to fresh seed if store file is malformed
    }

    const seeded: StoreData = {
      seedVersion: CURRENT_SEED_VERSION,
      categories: SEED_CATEGORIES.map((c) => ({ ...c })),
      products: SEED_PRODUCTS.map((p) => ({
        ...p,
        images: [...p.images],
        specifications: { ...p.specifications },
      })),
      orders: [],
      inquiries: [],
      adminCredential: null,
      orderCounter: 1041,
    };
    this.save(seeded);
    return seeded;
  }

  private save(nextData: StoreData = this.data): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STORE_PATH, JSON.stringify(nextData, null, 2), 'utf-8');
    } catch {
      // In read-only environments keep running in-memory safely
    }
  }

  public getCategories(): Category[] {
    return this.data.categories;
  }

  public addCategory(cat: Category): Category {
    this.data.categories.push(cat);
    this.save();
    return cat;
  }

  public updateCategory(id: string, patch: Partial<Category>): Category | null {
    const idx = this.data.categories.findIndex((c) => c.category_id === id);
    if (idx === -1) return null;
    this.data.categories[idx] = { ...this.data.categories[idx], ...patch, category_id: id };
    this.save();
    return this.data.categories[idx];
  }

  public getProducts(includeArchived = false): Product[] {
    return includeArchived
      ? this.data.products
      : this.data.products.filter((p) => p.active_status);
  }

  public getProductById(id: string): Product | undefined {
    return this.data.products.find((p) => p.product_id === id);
  }

  public addProduct(product: Product): Product {
    this.data.products.unshift(product);
    this.save();
    return product;
  }

  public updateProduct(id: string, patch: Partial<Product>): Product | null {
    const idx = this.data.products.findIndex((p) => p.product_id === id);
    if (idx === -1) return null;
    this.data.products[idx] = { ...this.data.products[idx], ...patch, product_id: id };
    this.save();
    return this.data.products[idx];
  }

  public decrementStock(items: { product_id: string; quantity: number }[]): { ok: boolean; error?: string } {
    for (const item of items) {
      const prod = this.getProductById(item.product_id);
      if (!prod || !prod.active_status) {
        return { ok: false, error: 'One or more selected products are no longer available.' };
      }
      if (prod.stock_quantity < item.quantity) {
        return {
          ok: false,
          error: `Insufficient stock for ${prod.name}. Available: ${prod.stock_quantity}.`,
        };
      }
    }

    for (const item of items) {
      const prod = this.getProductById(item.product_id)!;
      prod.stock_quantity -= item.quantity;
    }
    this.save();
    return { ok: true };
  }

  public nextOrderReference(): string {
    this.data.orderCounter += 1;
    this.save();
    return `NF-2026-${this.data.orderCounter}`;
  }

  public addOrder(order: Order): Order {
    this.data.orders.unshift(order);
    this.save();
    return order;
  }

  public getOrders(): Order[] {
    return this.data.orders;
  }

  public getOrderById(id: string): Order | undefined {
    return this.data.orders.find((o) => o.order_id === id || o.order_reference === id);
  }

  public updateOrder(orderId: string, patch: Partial<Order>): Order | null {
    const idx = this.data.orders.findIndex((o) => o.order_id === orderId);
    if (idx === -1) return null;
    this.data.orders[idx] = { ...this.data.orders[idx], ...patch, order_id: orderId };
    this.save();
    return this.data.orders[idx];
  }

  public addInquiry(inquiry: SupportInquiry): SupportInquiry {
    this.data.inquiries.unshift(inquiry);
    this.save();
    return inquiry;
  }

  public getAdminCredential(): AdminCredential | null {
    return this.data.adminCredential;
  }

  public setAdminCredential(cred: AdminCredential): void {
    this.data.adminCredential = cred;
    this.save();
  }
}
