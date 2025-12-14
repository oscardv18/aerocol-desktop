import { initDB } from "./lib/db";
import { categoryService } from "./services/CategoryService";
import { customerService } from "./services/CustomerService";
import { productService } from "./services/ProductService";
import { saleService } from "./services/SaleService";
import { userService } from "./services/UserService";

async function verifyLogic() {
  console.log("Initializing Database...");
  await initDB();

  console.log("Creating Test Data...");

  // 1. Create User
  const userId = await userService.create({
    name: "Test User",
    email: "test@example.com",
    role: "admin",
    password_hash: "hashed_password",
  });
  console.log("User Created:", userId);

  // 2. Create Category
  const categoryId = await categoryService.create({
    name: "Electronics",
    description: "Gadgets and devices",
  });
  console.log("Category Created:", categoryId);

  // 3. Create Product
  const productId = await productService.create({
    category_id: categoryId,
    name: "Laptop",
    sku: "LAP-001",
    unit_price: 1000,
    stock: 10,
    type: "physical",
  });
  console.log("Product Created:", productId);

  // 4. Create Customer
  const customerId = await customerService.create({
    customer_name: "John Doe",
    email: "john@example.com",
  });
  console.log("Customer Created:", customerId);

  // 5. Perform Sale
  console.log("Performing Sale...");
  try {
    const saleId = await saleService.createSale({
      customer_id: customerId,
      user_id: userId,
      items: [{ product_id: productId, quantity: 2 }],
    });
    console.log("Sale Completed Successfully! Sale ID:", saleId);

    // 6. Verify Stock
    const product = await productService.find(productId);
    console.log(`Product Stock after sale: ${product?.stock} (Expected: 8)`);

    if (product?.stock === 8) {
      console.log("VERIFICATION PASSED: Stock updated correctly.");
    } else {
      console.error("VERIFICATION FAILED: Stock mismatch.");
    }
  } catch (error) {
    console.error("Sale Failed:", error);
  }
}

// Execute if running in a context where we can (this is a bit tricky in pure browser/tauri context without UI,
// but we will call this from App.tsx temporarily to test)
export default verifyLogic;
