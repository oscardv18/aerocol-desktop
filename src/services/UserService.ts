import { BaseService } from "./BaseService";
import { getDb } from "@/lib/db";

export interface User {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  created_at: string;
}

export class UserService extends BaseService<User> {
  tableName = "users";

  async findByEmail(email: string): Promise<User | null> {
    const db = await getDb();
    const result = await db.select<User[]>(
      `SELECT * FROM ${this.tableName} WHERE email = $1`,
      [email]
    );
    return result[0] || null;
  }

  async verifyCredentials(
    email: string,
    password_hash: string
  ): Promise<User | null> {
    const user = await this.findByEmail(email);
    if (!user) return null;

    // In a real app, use bcrypt.compare(password, user.password_hash)
    // For this offline simulation, we check if the hash matches directly
    if (user.password_hash === password_hash) {
      return user;
    }
    return null;
  }
}

export const userService = new UserService();
