import { BaseService } from "./BaseService";
import { getDb } from "@/lib/db"; // Quitamos executeTransaction de aquí si quieres, o déjalo sin usar
import { productService } from "./ProductService";

export interface Sale {
  id: number;
  customer_id: number;
  user_id: number;
  status: string;
  total: number;
  due_date: string | null;
  created_at: string;
}

export interface SaleItem {
  id: number;
  sale_id: number;
  product_id: number;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface CreateSaleDTO {
  customer_id: number;
  user_id: number;
  due_date?: string;
  items: {
    product_id: number;
    quantity: number;
  }[];
}

export class SaleService extends BaseService<Sale> {
  tableName = "sales";

  async createSale(data: CreateSaleDTO): Promise<number> {
    // 0. Pre-fetch and Validate Products (Fase de Lectura)
    // Esto se queda igual, está perfecto.
    const productsMap = new Map<number, any>();

    for (const item of data.items) {
      const product = await productService.find(item.product_id);
      if (!product) {
        throw new Error(`Product ${item.product_id} not found`);
      }
      if (product.type === "physical" && product.stock < item.quantity) {
        throw new Error(`Insufficient stock for product ${product.name}`);
      }
      productsMap.set(item.product_id, product);
    }

    // --- AQUÍ EMPIEZA EL CAMBIO ---

    // ANTES: return await executeTransaction(async (txDb: Database) => { ...

    // AHORA: Obtenemos la conexión directa SIN transacción
    const txDb = await getDb();

    // 1. Create Sale Record (initial)
    const saleResult = await txDb.execute(
      `INSERT INTO sales (customer_id, user_id, status, total, due_date) 
       VALUES ($1, $2, 'confirmed', 0, $3)`,
      [data.customer_id, data.user_id, data.due_date || null]
    );
    const saleId = saleResult.lastInsertId;

    if (typeof saleId !== "number") {
      throw new Error("Failed to retrieve sale ID");
    }

    let total = 0;

    // 2. Process Items (Write Phase)
    for (const item of data.items) {
      const product = productsMap.get(item.product_id);

      const unitPrice = product.unit_price;
      const lineTotal = unitPrice * item.quantity;

      // Create Sale Item
      await txDb.execute(
        `INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, line_total)
         VALUES ($1, $2, $3, $4, $5)`,
        [saleId, product.id, item.quantity, unitPrice, lineTotal]
      );

      // Decrement Stock
      if (product.type === "physical") {
        await txDb.execute(
          `UPDATE products SET stock = stock - $1 WHERE id = $2`,
          [item.quantity, product.id]
        );
      }

      total += lineTotal;
    }

    // 3. Update Sale Totals
    await txDb.execute(`UPDATE sales SET total = $1 WHERE id = $2`, [
      total,
      saleId,
    ]);

    // ANTES: }); (Cierre de la transacción)

    // AHORA: Retornamos el ID directamente
    return saleId;
  }

  // ... El resto de métodos (getDashboardStats, getSaleDetails) se quedan IGUAL ...
  async getDashboardStats() {
    const db = await getDb();

    // 1. Total Sales
    const totalSalesResult = await db.select<{ total: number }[]>(
      "SELECT SUM(total) as total FROM sales"
    );
    const totalSales = totalSalesResult[0]?.total || 0;

    // 2. Accounts Receivable (Confirmed Sales)
    const receivablesResult = await db.select<{ total: number }[]>(
      "SELECT SUM(total) as total FROM sales WHERE status = 'confirmed'"
    );
    const accountsReceivable = receivablesResult[0]?.total || 0;

    // 3. Overdue Invoices
    const overdueInvoices = await db.select<Sale[]>(
      "SELECT * FROM sales WHERE status = 'confirmed' AND due_date < DATE('now')"
    );

    // 4. Top Customers
    const topCustomers = await db.select<
      { customer_id: number; total_spent: number; customer_name: string }[]
    >(
      `SELECT s.customer_id, SUM(s.total) as total_spent, c.customer_name 
       FROM sales s
       JOIN customers c ON s.customer_id = c.id
       GROUP BY s.customer_id 
       ORDER BY total_spent DESC 
       LIMIT 5`
    );

    // 5. Recent Sales (for the list)
    const recentSales = await db.select<
      { id: number; total: number; customer_name: string; email: string }[]
    >(
      `SELECT s.id, s.total, c.customer_name, c.email
       FROM sales s
       JOIN customers c ON s.customer_id = c.id
       ORDER BY s.created_at DESC
       LIMIT 5`
    );

    return {
      totalSales,
      accountsReceivable,
      overdueInvoices,
      topCustomers,
      recentSales,
    };
  }

  async getSaleDetails(id: number) {
    const db = await getDb();

    // 1. Sale Info + Customer Name
    const saleResult = await db.select<any[]>(
      `SELECT s.*, c.customer_name, c.email, c.document_id, u.name as user_name
       FROM sales s
       JOIN customers c ON s.customer_id = c.id
       JOIN users u ON s.user_id = u.id
       WHERE s.id = $1`,
      [id]
    );
    const sale = saleResult[0];

    if (!sale) return null;

    // 2. Items
    const items = await db.select<any[]>(
      `SELECT si.*, p.name as product_name, p.sku
       FROM sale_items si
       JOIN products p ON si.product_id = p.id
       WHERE si.sale_id = $1`,
      [id]
    );

    // 3. Payments
    const payments = await db.select<any[]>(
      "SELECT * FROM payments WHERE sale_id = $1 ORDER BY payment_date DESC",
      [id]
    );

    return {
      ...sale,
      items,
      payments,
    };
  }

  async getSalesTrendData() {
    const db = await getDb();
    return await db.select<{ date: string; total: number }[]>(
      `SELECT date(created_at) as date, SUM(total) as total 
       FROM sales 
       WHERE created_at >= date('now', '-30 days') 
       GROUP BY date(created_at) 
       ORDER BY date(created_at) ASC`
    );
  }

  async getSalesByCategoryData() {
    const db = await getDb();
    return await db.select<{ category: string; total: number }[]>(
      `SELECT c.name as category, SUM(si.line_total) as total 
       FROM sale_items si 
       JOIN products p ON si.product_id = p.id 
       JOIN categories c ON p.category_id = c.id 
       GROUP BY c.name`
    );
  }

  async getMonthlySalesData() {
    const db = await getDb();
    return await db.select<{ month: string; total: number }[]>(
      `SELECT strftime('%Y-%m', created_at) as month, SUM(total) as total 
       FROM sales 
       WHERE created_at >= date('now', '-12 months') 
       GROUP BY month 
       ORDER BY month ASC`
    );
  }
}

export const saleService = new SaleService();
