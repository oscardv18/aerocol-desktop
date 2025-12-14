import { BaseService } from "./BaseService";
import { getDb } from "@/lib/db";

export interface Payment {
  id: number;
  sale_id: number;
  amount: number;
  payment_date: string;
}

export class PaymentService extends BaseService<Payment> {
  tableName = "payments";

  async registerPayment(saleId: number, amount: number): Promise<void> {
    const db = await getDb();

    // Start Transaction
    await db.execute("BEGIN TRANSACTION");

    try {
      // 1. Insert Payment
      await db.execute(
        "INSERT INTO payments (sale_id, amount) VALUES ($1, $2)",
        [saleId, amount]
      );

      // 2. Check Totals
      const saleResult = await db.select<{ total: number }[]>(
        "SELECT total FROM sales WHERE id = $1",
        [saleId]
      );
      const saleTotal = saleResult[0]?.total || 0;

      const paymentsResult = await db.select<{ total_paid: number }[]>(
        "SELECT SUM(amount) as total_paid FROM payments WHERE sale_id = $1",
        [saleId]
      );
      const totalPaid = paymentsResult[0]?.total_paid || 0;

      // 3. Update Status if fully paid
      if (totalPaid >= saleTotal) {
        await db.execute("UPDATE sales SET status = 'paid' WHERE id = $1", [
          saleId,
        ]);
      }

      await db.execute("COMMIT");
    } catch (error) {
      await db.execute("ROLLBACK");
      console.error("Payment registration failed:", error);
      throw error;
    }
  }

  async getPaymentsBySaleId(saleId: number): Promise<Payment[]> {
    const db = await getDb();
    return await db.select<Payment[]>(
      "SELECT * FROM payments WHERE sale_id = $1 ORDER BY payment_date DESC",
      [saleId]
    );
  }
}

export const paymentService = new PaymentService();
