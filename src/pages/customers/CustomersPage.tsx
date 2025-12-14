import { useEffect, useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { DataTable } from "@/components/ui/data-table";
import { createColumns } from "./columns";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Plus } from "lucide-react";
import { customerService, Customer } from "@/services/CustomerService";

const customerSchema = z.object({
  customer_name: z.string().min(1, "El nombre es requerido"),
  document_id: z.string().optional(),
  email: z.string().email("Correo inválido").optional().or(z.literal("")),
  phone: z.string().optional(),
});

type CustomerFormValues = z.infer<typeof customerSchema>;

export function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema) as any,
    defaultValues: {
      customer_name: "",
      document_id: "",
      email: "",
      phone: "",
    },
  });

  useEffect(() => {
    loadCustomers();
  }, []);

  useEffect(() => {
    if (editingCustomer) {
      form.reset({
        customer_name: editingCustomer.customer_name,
        document_id: editingCustomer.document_id || "",
        email: editingCustomer.email || "",
        phone: editingCustomer.phone || "",
      });
    } else {
      form.reset({
        customer_name: "",
        document_id: "",
        email: "",
        phone: "",
      });
    }
  }, [editingCustomer, form]);

  async function loadCustomers() {
    const data = await customerService.getAll();
    setCustomers(data);
  }

  async function onSubmit(data: CustomerFormValues) {
    try {
      if (editingCustomer) {
        await customerService.update(editingCustomer.id, data);
      } else {
        await customerService.create(data);
      }
      await loadCustomers();
      setIsDialogOpen(false);
      setEditingCustomer(null);
    } catch (error) {
      console.error("Failed to save customer:", error);
    }
  }

  async function handleDelete(id: number) {
    try {
      await customerService.delete(id);
      await loadCustomers();
    } catch (error) {
      console.error("Failed to delete customer:", error);
    }
  }

  const columns = useMemo(() => createColumns(
    (customer) => {
      setEditingCustomer(customer);
      setIsDialogOpen(true);
    },
    (customer) => handleDelete(customer.id)
  ), []);

  return (
    <div className="flex-1 space-y-4 p-4 pt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">Clientes</h2>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) setEditingCustomer(null);
        }}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditingCustomer(null)}>
              <Plus className="mr-2 h-4 w-4" /> Agregar Cliente
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>{editingCustomer ? "Editar Cliente" : "Agregar Cliente"}</DialogTitle>
              <DialogDescription>
                {editingCustomer ? "Actualizar detalles del cliente." : "Crear un nuevo perfil de cliente."}
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="customer_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre</FormLabel>
                      <FormControl>
                        <Input placeholder="John Doe" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="document_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Documento de Identidad</FormLabel>
                      <FormControl>
                        <Input placeholder="V-12345678" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Correo Electrónico</FormLabel>
                      <FormControl>
                        <Input placeholder="john@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Teléfono</FormLabel>
                      <FormControl>
                        <Input placeholder="+58 412 1234567" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button type="submit">Guardar cambios</Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>


      <DataTable columns={columns} data={customers} searchKey="customer_name" />
    </div>
  );
}
