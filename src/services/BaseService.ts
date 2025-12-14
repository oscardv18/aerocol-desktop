import { getDb } from "@/lib/db";

export abstract class BaseService<T> {
  abstract tableName: string;

  async getAll(): Promise<T[]> {
    const db = await getDb();
    return await db.select<T[]>(`SELECT * FROM ${this.tableName}`);
  }

  async find(id: number | string): Promise<T | null> {
    const db = await getDb();
    const result = await db.select<T[]>(
      `SELECT * FROM ${this.tableName} WHERE id = $1`,
      [id]
    );
    return result[0] || null;
  }

  async create(data: Partial<T>): Promise<number> {
    const db = await getDb();
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ");

    const query = `INSERT INTO ${this.tableName} (${keys.join(
      ", "
    )}) VALUES (${placeholders})`;
    const result = await db.execute(query, values);

    if (typeof result.lastInsertId !== "number") {
      throw new Error("Failed to retrieve insert ID");
    }

    return result.lastInsertId;
  }

  async update(id: number | string, data: Partial<T>): Promise<void> {
    const db = await getDb();
    const keys = Object.keys(data);
    const values = Object.values(data);
    const setClause = keys.map((key, i) => `${key} = $${i + 1}`).join(", ");

    const query = `UPDATE ${this.tableName} SET ${setClause} WHERE id = $${
      keys.length + 1
    }`;
    await db.execute(query, [...values, id]);
  }

  async delete(id: number | string): Promise<void> {
    const db = await getDb();
    await db.execute(`DELETE FROM ${this.tableName} WHERE id = $1`, [id]);
  }
}
