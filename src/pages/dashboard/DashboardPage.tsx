import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  YAxis,
  Tooltip,
} from "recharts";
import {
  DollarSign,
  CreditCard,
  Activity,
  AlertCircle,
  Download,
  Upload,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { productService } from "@/services/ProductService";
import { customerService } from "@/services/CustomerService";
import { saleService, Sale } from "@/services/SaleService";
import { syncService } from "@/services/SyncService";
import { useExchangeRate } from "@/hooks/useExchangeRate";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  Pie,
  PieChart,
  Cell,
} from "recharts";
import { toast } from "sonner";


export function DashboardPage() {
  const { rate, loading: rateLoading } = useExchangeRate();
  const [stats, setStats] = useState({
    totalSales: 0,
    accountsReceivable: 0,
    activeProducts: 0,
    totalCustomers: 0,
    overdueInvoices: [] as Sale[],
    recentSales: [] as { id: number; total: number; customer_name: string; email: string }[],
    topCustomers: [] as { customer_id: number; total_spent: number; customer_name: string }[],
    trendData: [] as { date: string; total: number }[],
    categoryData: [] as { category: string; total: number }[],
    monthlyData: [] as { name: string; total: number }[],
  });

  const trendConfig = {
    total: {
      label: "Sales",
      color: "var(--chart-1)",
    },
  } satisfies ChartConfig;

  const categoryConfig = {
    total: {
      label: "Total",
    },
    // Dynamic colors will be assigned in render
  } satisfies ChartConfig;

  useEffect(() => {
    async function loadStats() {
      const products = await productService.getAll();
      const customers = await customerService.getAll();
      const dashboardStats = await saleService.getDashboardStats();
      const trendDataRaw = await saleService.getSalesTrendData();
      const categoryData = await saleService.getSalesByCategoryData();
      const monthlyDataRaw = await saleService.getMonthlySalesData();

      // Process Trend Data (Last 30 Days)
      const trendDataMap = new Map(trendDataRaw.map((item) => [item.date, item.total]));
      const trendData = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split("T")[0];
        trendData.push({
          date: dateStr,
          total: trendDataMap.get(dateStr) || 0,
        });
      }

      // Process Monthly Data (Last 12 Months)
      const monthlyDataMap = new Map(monthlyDataRaw.map((item) => [item.month, item.total]));
      const monthlyData = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const monthStr = d.toISOString().slice(0, 7); // YYYY-MM
        const [year, month] = monthStr.split("-");
        const dateObj = new Date(parseInt(year), parseInt(month) - 1);
        
        monthlyData.push({
          name: dateObj.toLocaleString("default", { month: "short" }),
          total: monthlyDataMap.get(monthStr) || 0,
        });
      }
      
      setStats({
        totalSales: dashboardStats.totalSales,
        accountsReceivable: dashboardStats.accountsReceivable,
        activeProducts: products.length,
        totalCustomers: customers.length,
        overdueInvoices: dashboardStats.overdueInvoices,
        recentSales: dashboardStats.recentSales,
        topCustomers: dashboardStats.topCustomers,
        trendData,
        categoryData,
        monthlyData,
      });
    }
    loadStats();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
  };

  const formatVEF = (amount: number) => {
    if (!rate) return "Cargando...";
    return new Intl.NumberFormat("es-VE", {
      style: "currency",
      currency: "VES",
    }).format(amount * rate);
  };

  return (
    <div className="flex-1 space-y-4 p-4 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">Inicio</h2>
        <div className="flex items-center space-x-2">
           <span className="text-sm text-muted-foreground mr-4">
              Tasa de Cambio: {rateLoading ? "..." : `1 USD = ${rate} VES`}
           </span>


           <Button variant="outline" size="sm" onClick={async () => {
             await syncService.exportData();
             toast.success("Datos exportados exitosamente");
           }}>
             <Download className="mr-2 h-4 w-4" />
              Exportar
           </Button>
           <Button variant="outline" size="sm" onClick={async () => {
             await syncService.importData();
             toast.success("Datos importados exitosamente");
           }}>
             <Upload className="mr-2 h-4 w-4" />
              Importar
           </Button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>Tendencia de Ventas (30 Días)</CardTitle>
            <CardDescription>
              Desempeño diario de ventas
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={trendConfig} className="h-[200px] w-full">
              <AreaChart
                accessibilityLayer
                data={stats.trendData}
                margin={{
                  left: 12,
                  right: 12,
                }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tickFormatter={(value) => {
                    const date = new Date(value);
                    return date.toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    });
                  }}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="line" />}
                />
                <defs>
                  <linearGradient id="fillTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-total)" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="var(--color-total)" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <Area
                  dataKey="total"
                  type="natural"
                  fill="url(#fillTotal)"
                  fillOpacity={0.4}
                  stroke="var(--color-total)"
                  stackId="a"
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ingresos Totales</CardTitle>
            <DollarSign className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(stats.totalSales)}</div>
            <p className="text-xs text-muted-foreground">
              {formatVEF(stats.totalSales)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cuentas por Cobrar</CardTitle>
            <CreditCard className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{formatCurrency(stats.accountsReceivable)}</div>
            <p className="text-xs text-muted-foreground">
              {formatVEF(stats.accountsReceivable)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Facturas Vencidas</CardTitle>
            <AlertCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{stats.overdueInvoices.length}</div>
            <p className="text-xs text-muted-foreground">
              Facturas vencidas
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Productos Activos</CardTitle>
            <Activity className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{stats.activeProducts}</div>
            <p className="text-xs text-muted-foreground">
              Productos en catálogo
            </p>
          </CardContent>
        </Card>
        <Card className="col-span-2 md:col-span-1">
          <CardHeader>
            <CardTitle>Ventas por Categoría</CardTitle>
            <CardDescription>Distribución</CardDescription>
          </CardHeader>
          <CardContent>
             <ChartContainer config={categoryConfig} className="mx-auto aspect-square max-h-[200px]">
              <PieChart>
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent hideLabel />}
                />
                <Pie
                  data={stats.categoryData}
                  dataKey="total"
                  nameKey="category"
                  innerRadius={50}
                  strokeWidth={5}
                >
                  {stats.categoryData.map((_, index) => (
                     <Cell key={`cell-${index}`} fill={`var(--chart-${(index % 5) + 1})`} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Resumen</CardTitle>
          </CardHeader>
          <CardContent className="pl-2">
            <ResponsiveContainer width="100%" height={350}>
              <BarChart data={stats.monthlyData}>
                <XAxis
                  dataKey="name"
                  stroke="#888888"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#888888"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `$${value}`}
                />
                <Tooltip 
                    cursor={{fill: 'transparent'}}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="total" fill="currentColor" radius={[4, 4, 0, 0]} className="fill-primary" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Ventas Recientes</CardTitle>
            <CardDescription>
              Últimas transacciones.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-8">
              {stats.recentSales.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay ventas recientes.</p>
              ) : (
                stats.recentSales.map((sale) => (
                  <div key={sale.id} className="flex items-center">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback>{sale.customer_name.substring(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className="ml-4 space-y-1">
                      <p className="text-sm font-medium leading-none">{sale.customer_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {sale.email}
                      </p>
                    </div>
                    <div className="ml-auto font-medium">{formatCurrency(sale.total)}</div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
