import Database from "@tauri-apps/plugin-sql";

const DB_NAME = "sqlite:aerocol.db";

type Migration = {
  name: string;
  sql: string;
};

// Define your migrations here
const migrations: Migration[] = [
  {
    name: "001_create_initial_schema",
    sql: `
      -- Users
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        role TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- Categories
      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL
      );

      -- Products
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sku TEXT,
        name TEXT NOT NULL,
        description TEXT,
        unit_price DECIMAL(10, 2) DEFAULT 0,
        stock INTEGER DEFAULT 0,
        category_id INTEGER NOT NULL,
        type TEXT DEFAULT 'physical',
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
      );

      -- Customers
      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_name TEXT NOT NULL,
        email TEXT,
        phone TEXT,
        document_id TEXT UNIQUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      -- Sales
      CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        total DECIMAL(10, 2) DEFAULT 0,
        status TEXT DEFAULT 'pending',
        due_date DATE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      -- Sale Items
      CREATE TABLE IF NOT EXISTS sale_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER DEFAULT 1,
        unit_price DECIMAL(10, 2) DEFAULT 0,
        line_total DECIMAL(10, 2) DEFAULT 0,
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
      );

      -- Settings
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `,
  },
  {
    name: "002_create_payments_table",
    sql: `
      CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        payment_date DATE DEFAULT CURRENT_DATE,
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
      );
    `,
  },
];

let dbInstance: Database | null = null;

export async function getDb(): Promise<Database> {
  if (!dbInstance) {
    dbInstance = await Database.load(DB_NAME);
    // Enable WAL mode for better concurrency
    await dbInstance.execute("PRAGMA journal_mode=WAL;");
    // Set busy timeout to 5000ms to avoid "database is locked" errors
    await dbInstance.execute("PRAGMA busy_timeout = 5000;");

    const mode = await dbInstance.select<any[]>("PRAGMA journal_mode;");
    console.log("Database Journal Mode:", mode);
  }
  return dbInstance;
}

export async function initDB() {
  const db = await getDb();

  // Create migrations table if it doesn't exist
  await db.execute(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Run pending migrations
  for (const migration of migrations) {
    const executed = await db.select<any[]>(
      "SELECT * FROM _migrations WHERE name = $1",
      [migration.name]
    );

    if (executed.length === 0) {
      console.log(`Running migration: ${migration.name}`);
      try {
        await db.execute(migration.sql);
        await db.execute("INSERT INTO _migrations (name) VALUES ($1)", [
          migration.name,
        ]);
        console.log(`Migration ${migration.name} completed.`);
      } catch (error) {
        console.error(`Failed to run migration ${migration.name}:`, error);
        throw error;
      }
    }
  }
}

class Mutex {
  private queue: Promise<void> = Promise.resolve();

  async lock(): Promise<() => void> {
    let unlock: () => void = () => {};

    // Create a new promise that resolves when the previous one is done
    // and exposes its own resolve function as 'unlock'
    const next = new Promise<void>((resolve) => {
      unlock = resolve;
    });

    // Wait for the previous lock to be released
    const prev = this.queue;
    this.queue = this.queue.then(() => next);

    await prev;

    return unlock;
  }
}

const transactionMutex = new Mutex();

export async function executeTransaction<T>(
  operation: (db: Database) => Promise<T>,
  maxRetries = 5,
  baseDelay = 100
): Promise<T> {
  // 1. Bloqueamos el Mutex para que nadie más entre en JS
  const unlock = await transactionMutex.lock();

  try {
    const db = await getDb();

    // 🔍 PARCHE DE SEGURIDAD (AUTO-LIMPIEZA)
    // Antes de empezar, intentamos hacer un ROLLBACK preventivo.
    // Si había una transacción "zombie" abierta por error, esto la mata.
    // Si no había ninguna, SQLite dará error, pero lo ignoramos.
    try {
      await db.execute("ROLLBACK");
    } catch (e) {
      // Ignoramos el error. Si falla es bueno: significa que la vía estaba libre.
    }

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        // 2. Ahora sí, iniciamos la transacción limpia
        await db.execute("BEGIN IMMEDIATE TRANSACTION");

        try {
          const result = await operation(db);
          await db.execute("COMMIT");
          return result;
        } catch (opError) {
          // Si falla la operación interna, hacemos Rollback
          try {
            await db.execute("ROLLBACK");
          } catch (rollbackError) {
            console.error(
              "Rollback falló (probablemente ya se hizo):",
              rollbackError
            );
          }
          throw opError;
        }
      } catch (error: any) {
        // Lógica de reintento si la base de datos está ocupada (Lock)
        const isBusy =
          error?.code === 5 ||
          (typeof error === "string" && error.includes("database is locked")) ||
          (error?.message && error.message.includes("database is locked"));

        if (isBusy && attempt < maxRetries - 1) {
          const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 100;
          console.warn(
            `Base de datos ocupada, reintentando... (${
              attempt + 1
            }/${maxRetries})`
          );

          // Intentamos limpiar de nuevo antes de reintentar
          try {
            await db.execute("ROLLBACK");
          } catch (e) {}

          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }

        throw error;
      }
    }

    throw new Error("La transacción falló después de varios intentos");
  } finally {
    // 3. Liberamos el Mutex siempre
    unlock();
  }
}
