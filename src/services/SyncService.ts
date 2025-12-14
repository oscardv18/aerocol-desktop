import { getDb } from "@/lib/db";
import { save, open } from "@tauri-apps/plugin-dialog";
import { writeTextFile, readTextFile } from "@tauri-apps/plugin-fs";
import { toast } from "sonner";

export class SyncService {
  async exportData() {
    try {
      const db = await getDb();

      // 1. Get today's sales
      const sales = await db.select<any[]>(
        "SELECT * FROM sales WHERE date(created_at) = date('now')"
      );

      if (sales.length === 0) {
        toast.info("No sales found for today to export.");
        return;
      }

      const exportData = {
        version: 1,
        exported_at: new Date().toISOString(),
        sales: [] as any[],
      };

      // 2. Get details for each sale
      for (const sale of sales) {
        const items = await db.select<any[]>(
          "SELECT * FROM sale_items WHERE sale_id = $1",
          [sale.id]
        );
        const payments = await db.select<any[]>(
          "SELECT * FROM payments WHERE sale_id = $1",
          [sale.id]
        );

        exportData.sales.push({
          ...sale,
          items,
          payments,
        });
      }

      // 3. Save to file
      const filePath = await save({
        filters: [
          {
            name: "JSON",
            extensions: ["json"],
          },
        ],
        defaultPath: `aerocol_export_${
          new Date().toISOString().split("T")[0]
        }.json`,
      });

      if (filePath) {
        await writeTextFile(filePath, JSON.stringify(exportData, null, 2));
        toast.success(`Exported ${sales.length} sales successfully.`);
      }
    } catch (error) {
      console.error("Export failed:", error);
      toast.error("Failed to export data.");
    }
  }

  async importData() {
    try {
      // 1. Open file
      const filePath = await open({
        multiple: false,
        filters: [
          {
            name: "JSON",
            extensions: ["json"],
          },
        ],
      });

      if (!filePath) return;

      const content = await readTextFile(filePath as string);
      const data = JSON.parse(content);

      if (!data.sales || !Array.isArray(data.sales)) {
        toast.error("Invalid file format.");
        return;
      }

      const db = await getDb();
      let importedCount = 0;

      // 2. Process imports
      // We process sequentially to avoid locking issues
      for (const saleData of data.sales) {
        // Check if sale already exists (optional, but good practice to avoid duplicates if UUIDs were used.
        // Since we use auto-increment IDs, we'll just insert as NEW records to avoid conflicts,
        // OR we could check by some other unique constraint.
        // For now, we assume we are importing into a different DB or restoring, so we insert as new.)

        // Start a "logical" transaction for this sale
        // Note: We are not using explicit BEGIN/COMMIT here to keep it simple with the helper,
        // but ideally we should. Given the previous context about locking, we'll do direct inserts.

        const result = await db.execute(
          `INSERT INTO sales (customer_id, user_id, total, status, due_date, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            saleData.customer_id,
            saleData.user_id,
            saleData.total,
            saleData.status,
            saleData.due_date,
            saleData.created_at,
          ]
        );

        const newSaleId = result.lastInsertId;

        // Insert Items
        for (const item of saleData.items) {
          await db.execute(
            `INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, line_total)
             VALUES ($1, $2, $3, $4, $5)`,
            [
              newSaleId,
              item.product_id,
              item.quantity,
              item.unit_price,
              item.line_total,
            ]
          );

          // Update Stock (Deduct again)
          // NOTE: This assumes the import is "adding" these sales to the local inventory context.
          await db.execute(
            "UPDATE products SET stock = stock - $1 WHERE id = $2",
            [item.quantity, item.product_id]
          );
        }

        // Insert Payments
        for (const payment of saleData.payments) {
          await db.execute(
            `INSERT INTO payments (sale_id, amount, payment_date)
             VALUES ($1, $2, $3)`,
            [newSaleId, payment.amount, payment.payment_date]
          );
        }

        importedCount++;
      }

      toast.success(`Imported ${importedCount} sales successfully.`);
    } catch (error) {
      console.error("Import failed:", error);
      toast.error("Failed to import data.");
    }
  }
}

export const syncService = new SyncService();
