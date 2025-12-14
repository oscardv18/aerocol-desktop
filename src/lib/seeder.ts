import { getDb, initDB } from "./db";

export async function seedDatabase() {
  // Ensure DB is initialized and migrations are run
  await initDB();

  const db = await getDb();

  console.log("Starting database seed...");

  try {
    // 1. Clear existing data
    // Order matters due to foreign keys
    const tables = [
      "sale_items",
      "payments",
      "sales",
      "products",
      "categories",
      "customers",
      "users",
    ];

    for (const table of tables) {
      try {
        await db.execute(`DELETE FROM ${table}`);
      } catch (e) {
        console.warn(`Could not clear table ${table} (might not exist):`, e);
      }
    }

    // Reset Auto Increment (SQLite specific)
    try {
      await db.execute(
        "DELETE FROM sqlite_sequence WHERE name IN ('sale_items', 'payments', 'sales', 'products', 'categories', 'customers', 'users')"
      );
    } catch (e) {
      console.warn("Could not reset sqlite_sequence:", e);
    }

    console.log("Tables cleared.");

    // 2. Create Users
    await db.execute(
      `INSERT INTO users (name, email, role, password_hash) VALUES 
       ('Admin User', 'admin@aerocol.com', 'admin', 'admin123'),
       ('Vendedor User', 'vendedor@aerocol.com', 'salesperson', 'vendedor123')`
    );
    console.log("Users created.");

    // 3. Create Categories
    const categories = [
      "Electronics",
      "Clothing",
      "Home & Garden",
      "Toys",
      "Books",
    ];
    for (const cat of categories) {
      await db.execute("INSERT INTO categories (name) VALUES ($1)", [cat]);
    }
    console.log("Categories created.");

    // 4. Create Products
    // We need category IDs first
    const catResult = await db.select<{ id: number }[]>(
      "SELECT id FROM categories"
    );
    const catIds = catResult.map((c) => c.id);

    const products = [];
    for (let i = 1; i <= 20; i++) {
      const catId = catIds[Math.floor(Math.random() * catIds.length)];
      products.push({
        sku: `SKU-${1000 + i}`,
        name: `Product Sample ${i}`,
        description: `Description for product ${i}`,
        unit_price: (Math.random() * 100 + 10).toFixed(2),
        stock: Math.floor(Math.random() * 50) + 10,
        category_id: catId,
        type: "physical",
      });
    }

    for (const p of products) {
      await db.execute(
        `INSERT INTO products (sku, name, description, unit_price, stock, category_id, type) 
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          p.sku,
          p.name,
          p.description,
          p.unit_price,
          p.stock,
          p.category_id,
          p.type,
        ]
      );
    }
    console.log("Products created.");

    // 5. Create Customers
    const customers = [
      {
        name: "John Doe",
        email: "john@example.com",
        doc: "V-12345678",
        phone: "555-0101",
      },
      {
        name: "Jane Smith",
        email: "jane@example.com",
        doc: "V-87654321",
        phone: "555-0102",
      },
      {
        name: "Bob Johnson",
        email: "bob@example.com",
        doc: "V-11223344",
        phone: "555-0103",
      },
      {
        name: "Alice Brown",
        email: "alice@example.com",
        doc: "V-44332211",
        phone: "555-0104",
      },
      {
        name: "Charlie Wilson",
        email: "charlie@example.com",
        doc: "V-99887766",
        phone: "555-0105",
      },
    ];

    for (const c of customers) {
      await db.execute(
        `INSERT INTO customers (customer_name, email, document_id, phone) 
         VALUES ($1, $2, $3, $4)`,
        [c.name, c.email, c.doc, c.phone]
      );
    }
    console.log("Customers created.");

    console.log("Database seeded successfully!");
    return true;
  } catch (error) {
    console.error("Seeding failed:", error);
    throw error;
  }
}
