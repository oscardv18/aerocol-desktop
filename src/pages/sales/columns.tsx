import { ColumnDef } from "@tanstack/react-table";
import { Sale } from "@/services/SaleService";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye } from "lucide-react";
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header";

export const createColumns = (
  onViewDetails: (sale: Sale) => void,
  rate: number | null
): ColumnDef<Sale>[] => [
  {
    accessorKey: "id",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="ID" />
    ),
    cell: ({ row }) => <div className="font-medium">#{row.getValue("id")}</div>,
  },
  {
    accessorKey: "created_at",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Fecha" />
    ),
    cell: ({ row }) => {
      const date = new Date(row.getValue("created_at"));
      return <div>{date.toLocaleDateString()}</div>;
    },
  },
  {
    accessorKey: "due_date",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Fecha de Vencimiento" />
    ),
    cell: ({ row }) => {
      const dueDate = row.getValue("due_date") as string | null;
      const status = row.getValue("status") as string;

      if (!dueDate) return <div className="text-muted-foreground">-</div>;

      const date = new Date(dueDate);
      // Set time to end of day to avoid false positives on the same day
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const isOverdue = date < today && status !== "paid";

      return (
        <div className="flex items-center gap-2">
          <span>{date.toLocaleDateString()}</span>
          {isOverdue && (
            <Badge variant="destructive" className="text-[10px] px-1 py-0 h-5">
              Vencida
            </Badge>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Estado" />
    ),
    cell: ({ row }) => {
      const status = row.getValue("status") as string;
      const statusMap: Record<string, string> = {
        paid: "Pagada",
        pending: "Pendiente",
        cancelled: "Cancelada",
        partial: "Parcial",
      };
      return (
        <Badge variant={status === "paid" ? "default" : "secondary"}>
          {statusMap[status] || status}
        </Badge>
      );
    },
  },
  {
    accessorKey: "total",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Total (USD)" />
    ),
    cell: ({ row }) => {
      const amount = parseFloat(row.getValue("total"));
      const formatted = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(amount);
      return <div>{formatted}</div>;
    },
  },
  {
    id: "total_ves",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Total (VES)" />
    ),
    cell: ({ row }) => {
      const amount = parseFloat(row.getValue("total"));
      const vesAmount = rate ? amount * rate : 0;
      const formatted = new Intl.NumberFormat("es-VE", {
        style: "currency",
        currency: "VES",
      }).format(vesAmount);
      return <div>{rate ? formatted : "..."}</div>;
    },
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const sale = row.original;
      return (
        <div className="text-right">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onViewDetails(sale)}
          >
            <Eye className="h-4 w-4" />
          </Button>
        </div>
      );
    },
  },
];
