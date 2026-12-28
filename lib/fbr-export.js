// Manual FBR portal upload export. No API link: the client downloads
// these files and uploads / enters them on the FBR portal himself.

import { withSellerDefaults } from "./seller";

function num(v) {
  return Math.round((Number(v) || 0) * 100) / 100;
}

export function fbrBillObject(bill, rawShop = {}) {
  const shop = withSellerDefaults(rawShop);
  const date = new Date(bill.created_at);
  const taxable = Math.max(0, num(bill.subtotal) - num(bill.discount));
  return {
    invoiceType: bill.invoice_type || "Sale Invoice",
    invoiceNumber: bill.number || "",
    invoiceDate: date.toISOString().slice(0, 10),
    invoiceTime: date.toTimeString().slice(0, 8),
    fbrInvoiceNumber: bill.fbr_invoice_number || "",
    invoiceRefNo: bill.procurement_ref || "",
    sellerBusinessName: shop.name,
    sellerNTNCNIC: shop.ntn || shop.cnic || "",
    sellerNTN: shop.ntn || "",
    sellerSTRN: shop.strn || "",
    sellerCNIC: shop.cnic || "",
    sellerProvince: shop.province || "",
    sellerAddress: shop.address || "",
    sellerContact: shop.phone || "",
    softwareRegNo: shop.software_reg_no || "",
    buyerBusinessName: bill.customer || "Walk-in Customer",
    buyerNTNCNIC: bill.buyer_ntn || bill.buyer_cnic || "",
    buyerNTN: bill.buyer_ntn || "",
    buyerSTRN: bill.buyer_strn || "",
    buyerCNIC: bill.buyer_cnic || "",
    buyerProvince: bill.buyer_province || "",
    buyerAddress: bill.buyer_address || "",
    buyerRegistrationType:
      bill.buyer_registration_type ||
      (bill.buyer_ntn || bill.buyer_strn ? "Registered" : "Unregistered"),
    items: (bill.items || []).map((l) => {
      const gst = num(l.gst ?? Math.round(num(l.amount) * 0.18));
      return {
        hsCode: l.hs_code || "",
        productCode: l.code || "",
        productDescription: l.name || "",
        rate: `${l.gst_rate ?? 18}%`,
        uoM: l.uom || "",
        quantity: Number(l.qty) || 0,
        unitPrice: num(l.price),
        valueSalesExcludingST: num(l.amount),
        salesTaxApplicable: gst,
        totalValues: num(l.total ?? num(l.amount) + gst),
        discount: 0,
        saleType: "Goods at standard rate (default)",
      };
    }),
    subtotalExcludingGST: num(bill.subtotal),
    discount: num(bill.discount),
    taxableValue: taxable,
    totalSalesTax: num(bill.gst),
    grandTotalIncludingGST: num(bill.total),
    received: num(bill.received),
    change: num(bill.change),
    balanceDue: num(bill.due),
  };
}

export function fbrJson(bills, shop) {
  const list = (Array.isArray(bills) ? bills : [bills]).map((b) => fbrBillObject(b, shop));
  return JSON.stringify(list.length === 1 ? list[0] : list, null, 2);
}

const CSV_COLUMNS = [
  ["invoiceNumber", "Invoice No."],
  ["invoiceDate", "Invoice Date"],
  ["invoiceTime", "Invoice Time"],
  ["invoiceType", "Invoice Type"],
  ["fbrInvoiceNumber", "FBR Invoice No."],
  ["invoiceRefNo", "Procurement / Reference No."],
  ["sellerBusinessName", "Seller Name"],
  ["sellerNTN", "Seller NTN"],
  ["sellerSTRN", "Seller STRN"],
  ["sellerCNIC", "Seller CNIC"],
  ["sellerProvince", "Seller Province"],
  ["sellerAddress", "Seller Address"],
  ["sellerContact", "Seller Contact"],
  ["softwareRegNo", "Software Reg. No."],
  ["buyerBusinessName", "Buyer Name"],
  ["buyerNTN", "Buyer NTN"],
  ["buyerSTRN", "Buyer STRN"],
  ["buyerCNIC", "Buyer CNIC"],
  ["buyerProvince", "Buyer Province"],
  ["buyerAddress", "Buyer Address"],
  ["buyerRegistrationType", "Buyer Registration Type"],
  ["hsCode", "HS Code"],
  ["productCode", "Product Code"],
  ["productDescription", "Item Description"],
  ["uoM", "UoM"],
  ["quantity", "Qty"],
  ["unitPrice", "Rate"],
  ["valueSalesExcludingST", "Value Excl. GST"],
  ["rate", "GST %"],
  ["salesTaxApplicable", "GST Amount"],
  ["totalValues", "Total Incl. GST"],
  ["subtotalExcludingGST", "Subtotal Excl. GST"],
  ["discount", "Discount"],
  ["taxableValue", "Taxable Value"],
  ["totalSalesTax", "GST Total"],
  ["grandTotalIncludingGST", "Grand Total Incl. GST"],
];

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function fbrCsv(bills, shop) {
  const list = Array.isArray(bills) ? bills : [bills];
  const rows = [CSV_COLUMNS.map(([, label]) => label).join(",")];
  for (const bill of list) {
    const obj = fbrBillObject(bill, shop);
    const items = obj.items.length ? obj.items : [{}];
    for (const item of items) {
      const merged = { ...obj, ...item, discount: obj.discount };
      rows.push(CSV_COLUMNS.map(([key]) => csvCell(merged[key])).join(","));
    }
  }
  return "﻿" + rows.join("\r\n");
}

export function downloadText(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportFbr(bills, shop, format) {
  const list = Array.isArray(bills) ? bills : [bills];
  const base =
    list.length === 1
      ? `FBR-${list[0].number || "invoice"}`
      : `FBR-all-bills-${new Date().toISOString().slice(0, 10)}`;
  if (format === "json") downloadText(`${base}.json`, fbrJson(list, shop), "application/json");
  else downloadText(`${base}.csv`, fbrCsv(list, shop), "text/csv;charset=utf-8");
}
