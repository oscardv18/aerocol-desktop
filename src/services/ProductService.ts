import { BaseService } from "./BaseService";
import { getDb } from "@/lib/db";

export interface Product {
  id: number;
  category_id: number;
  sku: string | null;
  name: string;
  unit_price: number;
  type: "physical" | "digital" | "service";
  stock: number;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export class ProductService extends BaseService<Product> {
  tableName = "products";

  async decrementStock(id: number, quantity: number): Promise<void> {
    const db = await getDb();
    await db.execute(
      `UPDATE ${this.tableName} SET stock = stock - $1 WHERE id = $2`,
      [quantity, id]
    );
  }

  async findBySku(sku: string): Promise<Product | null> {
    const db = await getDb();
    const result = await db.select<Product[]>(
      `SELECT * FROM ${this.tableName} WHERE sku = $1`,
      [sku]
    );
    return result[0] || null;
  }

  async getProductsWithCategories(): Promise<
    (Product & { category_name: string })[]
  > {
    const db = await getDb();
    return await db.select<(Product & { category_name: string })[]>(
      `SELECT p.*, c.name as category_name 
       FROM products p 
       JOIN categories c ON p.category_id = c.id
       ORDER BY p.name`
    );
  }

  async search(
    query: string
  ): Promise<(Product & { category_name: string })[]> {
    const db = await getDb();
    return await db.select<(Product & { category_name: string })[]>(
      `SELECT p.*, c.name as category_name 
       FROM products p 
       JOIN categories c ON p.category_id = c.id
       WHERE p.name LIKE $1 OR p.sku LIKE $1
       ORDER BY p.name`,
      [`%${query}%`]
    );
  }
}

export const productService = new ProductService();
