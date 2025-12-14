import { BaseService } from "./BaseService";
import { getDb } from "@/lib/db";

export interface Customer {
  id: number;
  customer_name: string;
  document_id: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
}

export class CustomerService extends BaseService<Customer> {
  tableName = "customers";

  async findByDocumentId(documentId: string): Promise<Customer | null> {
    const db = await getDb();
    const result = await db.select<Customer[]>(
      `SELECT * FROM ${this.tableName} WHERE document_id = $1`,
      [documentId]
    );
    return result[0] || null;
  }
}

export const customerService = new CustomerService();
