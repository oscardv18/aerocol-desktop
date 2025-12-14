import { initDB } from "./db";
import { userService } from "@/services/UserService";

export async function initializeApp() {
  console.log("Initializing application...");

  // 1. Initialize Database (Run migrations)
  await initDB();

  // 2. Check if we need to seed initial data
  const users = await userService.getAll();
  if (users.length === 0) {
    console.log("No users found. Seeding default admin user...");
    await userService.create({
      name: "Admin User",
      email: "admin@aerocol.com",
      role: "admin",
      password_hash: "admin123", // Simple password for now
    });
    console.log("Default user created: admin@aerocol.com / admin123");
  } else {
    console.log("Database already initialized with users.");
  }
}
