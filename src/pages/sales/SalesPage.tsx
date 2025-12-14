import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTable } from "@/components/ui/data-table";
import { createColumns } from "./columns";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { DollarSign } from "lucide-react";
import { saleService, Sale } from "@/services/SaleService";
import { paymentService } from "@/services/PaymentService";
import { useExchangeRate } from "@/hooks/useExchangeRate";
import { generateInvoicePDF } from "@/lib/pdfGenerator";
import { Printer } from "lucide-react";
import { toast } from "sonner";

const paymentSchema = z.object({
  amount: z.coerce.number().min(0.01, "Amount must be greater than 0"),
});

type PaymentFormValues = z.infer<typeof paymentSchema>;

export function SalesPage() {
  const navigate = useNavigate();
  const [sales, setSales] = useState<Sale[]>([]);
  const [selectedSale, setSelectedSale] = useState<any | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const { rate } = useExchangeRate();

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema) as any,
    defaultValues: {
      amount: 0,
    },
  });

  useEffect(() => {
    loadSales();
  }, []);

  async function loadSales() {
    const data = await saleService.getAll();
    // Sort by ID desc
    setSales(data.sort((a, b) => b.id - a.id));
  }

  async function handleViewDetails(id: number) {
    const details = await saleService.getSaleDetails(id);
    setSelectedSale(details);
    setIsDetailsOpen(true);
  }

  async function onRegisterPayment(data: PaymentFormValues) {
    if (!selectedSale) return;
    try {
      await paymentService.registerPayment(selectedSale.id, data.amount);
      // Reload details
      const updatedDetails = await saleService.getSaleDetails(selectedSale.id);
      setSelectedSale(updatedDetails);
      // Reload list to update status
      loadSales();
      form.reset({ amount: 0 });
    } catch (error) {
      console.error("Failed to register payment:", error);
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
  };

  const formatVEF = (amount: number) => {
    if (!rate) return "...";
    return new Intl.NumberFormat("es-VE", {
      style: "currency",
      currency: "VES",
    }).format(amount * rate);
  };

  const [showOverdue, setShowOverdue] = useState(false);

  // ... (existing useEffect and loadSales)

  const filteredSales = useMemo(() => {
    if (!showOverdue) return sales;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return sales.filter(sale => {
      if (sale.status === 'paid') return false;
      if (!sale.due_date) return false;
      const dueDate = new Date(sale.due_date);
      return dueDate < today;
    });
  }, [sales, showOverdue]);

  // ... (existing handlers)

  const columns = useMemo(() => createColumns(
    (sale) => handleViewDetails(sale.id),
    rate
  ), [rate]);

  const totalPaid = selectedSale?.payments.reduce((sum: number, p: any) => sum + p.amount, 0) || 0;
  const remaining = (selectedSale?.total || 0) - totalPaid;

  return (
    <div className="flex-1 space-y-4 p-4 pt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">Ventas</h2>
        <div className="flex items-center gap-4">
          <div className="flex items-center space-x-2">
            <input 
              type="checkbox" 
              id="overdue" 
              checked={showOverdue} 
              onChange={(e) => setShowOverdue(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
            />
            <label htmlFor="overdue" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
              Mostrar solo vencidas
            </label>
          </div>
          <Button onClick={() => navigate("/sales/new")}>Nueva Venta</Button>
        </div>
      </div>

      <DataTable columns={columns} data={filteredSales} searchKey="id" />

      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Detalles de Venta #{selectedSale?.id}</DialogTitle>
              <Button
                variant="outline"
                size="sm"
                className="mr-8"
                onClick={() => {
                  generateInvoicePDF({
                    sale: selectedSale,
                    items: selectedSale.items,
                    exchangeRate: rate,
                  });
                  toast.success("Factura PDF guardada exitosamente");
                }}
              >
                <Printer className="mr-2 h-4 w-4" />
                Imprimir Factura
              </Button>
            </div>
            <DialogDescription>
              Cliente: {selectedSale?.customer_name} ({selectedSale?.document_id})
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Items Table */}
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Producto</TableHead>
                    <TableHead className="text-right">Cant.</TableHead>
                    <TableHead className="text-right">Precio</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedSale?.items.map((item: any) => (
                    <TableRow key={item.id}>
                      <TableCell>{item.product_name}</TableCell>
                      <TableCell className="text-right">{item.quantity}</TableCell>
                      <TableCell className="text-right">{formatCurrency(item.unit_price)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(item.line_total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex justify-end space-x-4 text-sm font-medium">
              <div>Total: {formatCurrency(selectedSale?.total || 0)}</div>
              <div>({formatVEF(selectedSale?.total || 0)})</div>
            </div>

            {/* Payments Section */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Pagos</h3>
              <div className="rounded-md border bg-muted/50 p-4">
                <div className="flex justify-between mb-4">
                  <span>Pagado: {formatCurrency(totalPaid)}</span>
                  <span className={remaining > 0 ? "text-destructive" : "text-green-600"}>
                    Restante: {formatCurrency(remaining)}
                  </span>
                </div>

                {remaining > 0 && (
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onRegisterPayment)} className="flex items-end gap-4">
                      <FormField
                        control={form.control}
                        name="amount"
                        render={({ field }) => (
                          <FormItem className="flex-1">
                            <FormLabel>Registrar Pago (USD)</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <DollarSign className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input type="number" step="0.01" className="pl-8" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <Button type="submit">Agregar Pago</Button>
                    </form>
                  </Form>
                )}
              </div>

              {/* Payment History */}
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedSale?.payments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={2} className="text-center text-muted-foreground">
                          No hay pagos registrados.
                        </TableCell>
                      </TableRow>
                    ) : (
                      selectedSale?.payments.map((payment: any) => (
                        <TableRow key={payment.id}>
                          <TableCell>{new Date(payment.payment_date).toLocaleDateString()}</TableCell>
                          <TableCell className="text-right">{formatCurrency(payment.amount)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
