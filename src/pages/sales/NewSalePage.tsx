import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronsUpDown, Plus, Trash2, ShoppingCart, Calendar as CalendarIcon } from "lucide-react";
import { format, addDays } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";

import { customerService, Customer } from "@/services/CustomerService";
import { productService, Product } from "@/services/ProductService";
import { saleService } from "@/services/SaleService";
import { useAuth } from "@/context/AuthContext";
import { useExchangeRate } from "@/hooks/useExchangeRate";

interface CartItem {
  product: Product;
  quantity: number;
}

export function NewSalePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { rate } = useExchangeRate();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [openCustomer, setOpenCustomer] = useState(false);
  const [openProduct, setOpenProduct] = useState(false);
  
  const [cart, setCart] = useState<CartItem[]>([]);
  const [date, setDate] = useState<Date | undefined>(addDays(new Date(), 7));
  const [openDate, setOpenDate] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [customersData, productsData] = await Promise.all([
        customerService.getAll(),
        productService.getAll(),
      ]);
      setCustomers(customersData);
      setProducts(productsData);
    } catch (error) {
      console.error("Failed to load data:", error);
      toast.error("Failed to load customers or products");
    }
  }

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        // Check stock
        if (product.type === "physical" && existing.quantity + 1 > product.stock) {
          toast.error(`No hay suficiente stock para ${product.name}`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      // Check stock for new item
      if (product.type === "physical" && product.stock < 1) {
        toast.error(`No hay suficiente stock para ${product.name}`);
        return prev;
      }
      return [...prev, { product, quantity: 1 }];
    });
    setOpenProduct(false);
  };

  const updateQuantity = (productId: number, newQuantity: number) => {
    if (newQuantity < 1) return;
    
    setCart((prev) => {
      return prev.map((item) => {
        if (item.product.id === productId) {
           if (item.product.type === "physical" && newQuantity > item.product.stock) {
             toast.error(`No hay suficiente stock para ${item.product.name}`);
             return item;
           }
           return { ...item, quantity: newQuantity };
        }
        return item;
      });
    });
  };

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const calculateTotal = () => {
    return cart.reduce((sum, item) => sum + item.product.unit_price * item.quantity, 0);
  };

  const handleSubmit = async () => {
    if (!selectedCustomer) {
      toast.error("Por favor seleccione un cliente");
      return;
    }
    if (cart.length === 0) {
      toast.error("El carrito está vacío");
      return;
    }
    if (!user) {
      toast.error("Usuario no autenticado");
      return;
    }

    setIsSubmitting(true);
    try {
      await saleService.createSale({
        customer_id: selectedCustomer.id,
        user_id: user.id,
        due_date: date ? format(date, "yyyy-MM-dd") : undefined,
        items: cart.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
        })),
      });
      toast.success("Venta creada exitosamente");
      navigate("/sales");
    } catch (error) {
      console.error("Failed to create sale:", error);
      toast.error("Error al crear la venta");
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalUSD = calculateTotal();
  const totalVEF = rate ? totalUSD * rate : 0;

  const formatCurrency = (amount: number, currency: "USD" | "VES" = "USD") => {
    return new Intl.NumberFormat(currency === "USD" ? "en-US" : "es-VE", {
      style: "currency",
      currency,
    }).format(amount);
  };

  return (
    <div className="flex-1 space-y-4 p-4 pt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">Nueva Venta</h2>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        {/* Left Column: Selection & Cart */}
        <div className="col-span-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Cliente y Productos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Customer Selection */}
              <div className="flex flex-col space-y-1.5">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Cliente</label>
                <Popover open={openCustomer} onOpenChange={setOpenCustomer}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={openCustomer}
                      className="w-full justify-between"
                    >
                      {selectedCustomer
                        ? selectedCustomer.customer_name
                        : "Seleccionar cliente..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px] p-0">
                    <Command>
                      <CommandInput placeholder="Buscar cliente..." />
                      <CommandList>
                        <CommandEmpty>No se encontró cliente.</CommandEmpty>
                        <CommandGroup>
                          {customers.map((customer) => (
                            <CommandItem
                              key={customer.id}
                              value={customer.customer_name}
                              onSelect={() => {
                                setSelectedCustomer(customer);
                                setOpenCustomer(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selectedCustomer?.id === customer.id
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              <div className="flex flex-col">
                                <span>{customer.customer_name}</span>
                                <span className="text-xs text-muted-foreground">{customer.document_id}</span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              {/* Product Selection */}
              <div className="flex flex-col space-y-1.5">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Agregar Producto</label>
                <Popover open={openProduct} onOpenChange={setOpenProduct}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={openProduct}
                      className="w-full justify-between"
                    >
                      Seleccionar producto...
                      <Plus className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px] p-0">
                    <Command>
                      <CommandInput placeholder="Buscar producto..." />
                      <CommandList>
                        <CommandEmpty>No se encontró producto.</CommandEmpty>
                        <CommandGroup>
                          {products.map((product) => (
                            <CommandItem
                              key={product.id}
                              value={product.name}
                              onSelect={() => addToCart(product)}
                              disabled={product.type === "physical" && product.stock === 0}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  cart.some(item => item.product.id === product.id)
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              <div className="flex flex-col w-full">
                                <div className="flex justify-between">
                                  <span>{product.name}</span>
                                  <span>{formatCurrency(product.unit_price)}</span>
                                </div>
                                <div className="flex justify-between text-xs text-muted-foreground">
                                  <span>{product.sku}</span>
                                  <span>Existencia: {product.type === 'physical' ? product.stock : '∞'}</span>
                                </div>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </CardContent>
          </Card>

          {/* Cart Table */}
          <Card className="h-[500px] flex flex-col">
             <CardHeader>
              <CardTitle>Carrito ({cart.length} ítems)</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Producto</TableHead>
                    <TableHead className="w-[100px] text-center">Cant.</TableHead>
                    <TableHead className="text-right">Precio</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cart.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        El carrito está vacío. Agregue productos para comenzar.
                      </TableCell>
                    </TableRow>
                  ) : (
                    cart.map((item) => (
                      <TableRow key={item.product.id}>
                        <TableCell className="font-medium">
                          {item.product.name}
                          <div className="text-xs text-muted-foreground">{item.product.sku}</div>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateQuantity(item.product.id, parseInt(e.target.value) || 1)}
                            className="h-8 w-20 text-center mx-auto"
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(item.product.unit_price)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(item.product.unit_price * item.quantity)}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => removeFromCart(item.product.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Totals & Actions */}
        <div className="col-span-3 space-y-4">
           <Card>
            <CardHeader>
              <CardTitle>Resumen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatCurrency(totalUSD)}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center">
                <span className="font-bold text-xl">Total (USD)</span>
                <span className="font-bold text-xl">{formatCurrency(totalUSD)}</span>
              </div>
              <div className="flex justify-between items-center text-muted-foreground">
                <span>Total (VES)</span>
                <span>{formatCurrency(totalVEF, "VES")}</span>
              </div>
              <div className="text-xs text-muted-foreground text-right">
                Tasa: {rate ? formatCurrency(rate, "VES") : "Cargando..."}
              </div>

              <div className="flex flex-col space-y-1.5">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Fecha de Vencimiento</label>
                <Popover open={openDate} onOpenChange={setOpenDate}>
                  <PopoverTrigger asChild>
                    <Button
                      variant={"outline"}
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !date && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {date ? format(date, "PPP") : <span>Seleccionar fecha</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={date}
                      onSelect={(d) => {
                        setDate(d);
                        setOpenDate(false);
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              
              <Button 
                className="w-full mt-6" 
                size="lg" 
                onClick={handleSubmit}
                disabled={isSubmitting || cart.length === 0 || !selectedCustomer}
              >
                {isSubmitting ? "Procesando..." : (
                  <>
                    <ShoppingCart className="mr-2 h-4 w-4" />
                    Completar Venta
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
