import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface InvoiceData {
  sale: any;
  items: any[];
  exchangeRate: number | null;
}

export const generateInvoicePDF = (data: InvoiceData) => {
  const { sale, items, exchangeRate } = data;
  const doc = new jsPDF();

  // --- Header ---
  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text("AEROCOL", 105, 20, { align: "center" });

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Venta de Repuestos y Servicios", 105, 26, { align: "center" });

  // --- Invoice Details ---
  doc.setFontSize(12);
  doc.text(`Factura #: ${sale.id}`, 14, 40);
  doc.text(`Fecha: ${new Date(sale.created_at).toLocaleDateString()}`, 14, 46);
  doc.text(`Estado: ${sale.status.toUpperCase()}`, 14, 52);

  // --- Customer Details ---
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Cliente:", 140, 40);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(sale.customer_name || "N/A", 140, 46);
  doc.text(sale.document_id || "N/A", 140, 52);
  doc.text(sale.email || "", 140, 58);

  // --- Items Table ---
  const tableColumn = ["Producto", "Cant.", "Precio Unit.", "Total"];
  const tableRows = items.map((item) => [
    item.product_name,
    item.quantity,
    `$${item.unit_price.toFixed(2)}`,
    `$${item.line_total.toFixed(2)}`,
  ]);

  autoTable(doc, {
    startY: 65,
    head: [tableColumn],
    body: tableRows,
    theme: "striped",
    headStyles: { fillColor: [0, 0, 0] }, // Black header
  });

  // --- Totals ---
  const finalY = (doc as any).lastAutoTable.finalY + 10;

  doc.setFontSize(10);
  doc.text(`Subtotal:`, 120, finalY);
  doc.text(`$${sale.total.toFixed(2)}`, 190, finalY, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.text(`Total (USD):`, 120, finalY + 6);
  doc.text(`$${sale.total.toFixed(2)}`, 190, finalY + 6, { align: "right" });

  if (exchangeRate) {
    const totalVES = sale.total * exchangeRate;
    doc.setFont("helvetica", "normal");
    doc.text(`Tasa de Cambio:`, 120, finalY + 12);
    doc.text(`${exchangeRate.toFixed(2)} VES/USD`, 190, finalY + 12, {
      align: "right",
    });

    doc.setFont("helvetica", "bold");
    doc.text(`Total (VES):`, 120, finalY + 18);
    doc.text(`Bs. ${totalVES.toFixed(2)}`, 190, finalY + 18, {
      align: "right",
    });
  }

  // --- Footer ---
  doc.setFontSize(8);
  doc.text("Gracias por su compra.", 105, doc.internal.pageSize.height - 10, {
    align: "center",
  });

  // Save PDF
  doc.save(`factura_aerocol_${sale.id}.pdf`);
};
