import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { MainLayout } from "./components/layout/MainLayout";
import { DashboardPage } from "./pages/dashboard/DashboardPage";
import { ProductsPage } from "./pages/products/ProductsPage";
import { CustomersPage } from "./pages/customers/CustomersPage";
import { SalesPage } from "./pages/sales/SalesPage";
import { NewSalePage } from "./pages/sales/NewSalePage";
import { SettingsPage } from "./pages/settings/SettingsPage";
import { Toaster } from "@/components/ui/sonner";
import LoginPage from "./pages/auth/LoginPage";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { initializeApp } from "./lib/initialize_app";

function ProtectedRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

import { appDataDir } from "@tauri-apps/api/path";

import { ThemeProvider } from "@/components/theme-provider";

function App() {
  const [isReady, setIsReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  useEffect(() => {
    // Log the data directory for the user
    appDataDir().then((dir) => console.log("App Data Directory:", dir));

    initializeApp()
      .then(() => setIsReady(true))
      .catch((err) => {
        console.error("Initialization failed:", err);
        setInitError(err.toString());
      });
  }, []);

  if (initError) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 p-8 text-red-500">
        <h1 className="text-2xl font-bold">Initialization Failed</h1>
        <pre className="whitespace-pre-wrap rounded bg-gray-100 p-4 text-sm text-black">
          {initError}
        </pre>
      </div>
    );
  }

  if (!isReady) {
    return <div className="flex h-screen items-center justify-center">Initializing...</div>;
  }

  return (
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<MainLayout />}>
                <Route index element={<DashboardPage />} />
                <Route path="sales" element={<SalesPage />} />
                <Route path="sales/new" element={<NewSalePage />} />
                <Route path="products" element={<ProductsPage />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
        <Toaster />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
