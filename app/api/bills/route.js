import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/store';

export async function GET() {
  const db = readDb();
  const bills = [...db.bills].sort((a, b) => b.id - a.id).slice(0, 50);
  return NextResponse.json({ bills, shop: db.shop });
}

// Create a bill. Prices are always taken from the product record on
// the server, never trusted from the client.
export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const db = readDb();
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'Add at least one product to the bill' }, { status: 400 });
  }

  const lines = [];
  for (const item of items) {
    const product = db.products.find((p) => p.id === Number(item.product_id));
    if (!product) {
      return NextResponse.json({ error: 'One of the products no longer exists' }, { status: 400 });
    }
    const qty = Math.floor(Number(item.qty));
    if (!Number.isFinite(qty) || qty <= 0) {
      return NextResponse.json({ error: `Invalid quantity for ${product.name}` }, { status: 400 });
    }
    if (product.stock !== null && product.stock < qty) {
      return NextResponse.json(
        { error: `Only ${product.stock} × ${product.name} in stock` },
        { status: 400 }
      );
    }
    lines.push({
      product_id: product.id,
      name: product.name,
      code: product.code || '',
      price: product.price,
      qty,
      amount: Math.round(product.price * qty * 100) / 100,
    });
  }

  const subtotal = Math.round(lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
  let discount = Number(body.discount || 0);
  if (!Number.isFinite(discount) || discount < 0) discount = 0;
  if (discount > subtotal) discount = subtotal;
  discount = Math.round(discount * 100) / 100;

  // GST 18% on the discounted (taxable) amount. Each line carries its
  // share of GST so the invoice columns add up: Grand Total =
  // Subtotal - Discount + GST Total.
  const taxable = Math.round((subtotal - discount) * 100) / 100;
  const factor = subtotal > 0 ? taxable / subtotal : 0;
  for (const line of lines) {
    // GST rounds to whole rupees per line, like the sample invoice.
    line.gst = Math.round(line.amount * factor * 0.18);
    line.total = Math.round((line.amount + line.gst) * 100) / 100;
  }
  const gst = lines.reduce((s, l) => s + l.gst, 0);
  const total = Math.round((taxable + gst) * 100) / 100;
  let received = Number(body.received || 0);
  if (!Number.isFinite(received) || received < 0) received = 0;
  received = Math.round(received * 100) / 100;
  const change = Math.round((received - total) * 100) / 100;

  // Decrement tracked stock.
  for (const line of lines) {
    const product = db.products.find((p) => p.id === line.product_id);
    if (product && product.stock !== null) product.stock -= line.qty;
  }

  const bill = {
    id: db.nextBillId++,
    number: `INV-${String(db.nextBillId - 1).padStart(4, '0')}`,
    customer: String(body.customer || '').trim(),
    buyer_ntn: String(body.buyer_ntn || '').trim(),
    buyer_address: String(body.buyer_address || '').trim(),
    procurement_ref: String(body.procurement_ref || '').trim(),
    items: lines,
    subtotal,
    discount,
    gst,
    total,
    received,
    change: change > 0 ? change : 0,
    due: change < 0 ? Math.abs(change) : 0,
    created_at: new Date().toISOString(),
  };
  db.bills.push(bill);
  writeDb(db);
  return NextResponse.json({ bill, shop: db.shop }, { status: 201 });
}

// Delete a bill and put its stock back.
export async function DELETE(request) {
  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get('id'));
  const db = readDb();
  const bill = db.bills.find((b) => b.id === id);
  if (!bill) return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
  for (const line of bill.items) {
    const product = db.products.find((p) => p.id === line.product_id);
    if (product && product.stock !== null) product.stock += line.qty;
  }
  db.bills = db.bills.filter((b) => b.id !== id);
  writeDb(db);
  return NextResponse.json({ ok: true });
}
