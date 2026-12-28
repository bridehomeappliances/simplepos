import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/store';
import { isSupabaseMode, requireMember } from '@/lib/supabase';
import { withSellerDefaults } from '@/lib/seller';

function mapBill(row, items) {
  return {
    id: row.id,
    number: row.number,
    customer: row.customer || '',
    buyer_ntn: row.buyer_ntn || '',
    buyer_strn: row.buyer_strn || '',
    buyer_cnic: row.buyer_cnic || '',
    buyer_province: row.buyer_province || '',
    buyer_registration_type: row.buyer_registration_type || '',
    buyer_address: row.buyer_address || '',
    procurement_ref: row.procurement_ref || '',
    invoice_type: row.invoice_type || 'Sale Invoice',
    fbr_invoice_number: row.fbr_invoice_number || '',
    items: (items || []).map((l) => ({
      product_id: l.product_id,
      name: l.name,
      code: l.code || '',
      hs_code: l.hs_code || '',
      uom: l.uom || '',
      gst_rate: l.gst_rate === undefined || l.gst_rate === null ? 18 : Number(l.gst_rate),
      price: Number(l.price),
      qty: l.qty,
      amount: Number(l.amount),
      gst: Number(l.gst),
      total: Number(l.total),
    })),
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    gst: Number(row.gst),
    total: Number(row.total),
    received: Number(row.received),
    change: Number(row.change),
    due: Number(row.due),
    created_at: row.created_at,
  };
}

async function loadShop(supabase) {
  const { data: shop } = await supabase
    .from('shop_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();
  return withSellerDefaults(shop || {});
}

function fbrFields(body) {
  return {
    buyer_strn: String(body.buyer_strn || '').trim(),
    buyer_cnic: String(body.buyer_cnic || '').trim(),
    buyer_province: String(body.buyer_province || '').trim(),
    buyer_registration_type: body.buyer_registration_type === 'Registered' ? 'Registered' : 'Unregistered',
    invoice_type: 'Sale Invoice',
    fbr_invoice_number: String(body.fbr_invoice_number || '').trim(),
  };
}

export async function GET() {
  if (isSupabaseMode()) {
    const { supabase, error } = await requireMember();
    if (error) return NextResponse.json(error.body, { status: error.status });
    const { data: bills, error: bErr } = await supabase
      .from('bills')
      .select('*, bill_items(*)')
      .order('id', { ascending: false })
      .limit(50);
    if (bErr) return NextResponse.json({ error: bErr.message }, { status: 500 });
    return NextResponse.json({
      bills: (bills || []).map((b) => mapBill(b, b.bill_items)),
      shop: await loadShop(supabase),
    });
  }
  const db = readDb();
  const bills = [...db.bills].sort((a, b) => b.id - a.id).slice(0, 50);
  return NextResponse.json({ bills, shop: db.shop });
}

// Create a bill. Prices are always taken from the product record on
// the server, never trusted from the client.
export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'Add at least one product to the bill' }, { status: 400 });
  }

  if (isSupabaseMode()) {
    const { supabase, error: authError } = await requireMember();
    if (authError) return NextResponse.json(authError.body, { status: authError.status });
    const { data: bill, error: rpcError } = await supabase.rpc('create_bill', {
      p_customer: String(body.customer || '').trim(),
      p_buyer_ntn: String(body.buyer_ntn || '').trim(),
      p_buyer_address: String(body.buyer_address || '').trim(),
      p_procurement_ref: String(body.procurement_ref || '').trim(),
      p_discount: Number(body.discount || 0) || 0,
      p_received: Number(body.received || 0) || 0,
      p_items: items.map((i) => ({
        product_id: Number(i.product_id),
        qty: Math.floor(Number(i.qty)),
      })),
    });
    if (rpcError) {
      const msg = rpcError.message || 'Could not save the bill';
      const status = /in stock|Quantity|no items|not found/i.test(msg) ? 400 : 500;
      return NextResponse.json({ error: msg }, { status });
    }
    const fbr = fbrFields(body);
    // Best effort: if the FBR columns are not migrated yet this update
    // fails silently and the invoice still prints with the values below.
    await supabase.from('bills').update(fbr).eq('id', bill.id);
    const { data: lines } = await supabase
      .from('bill_items')
      .select('*')
      .eq('bill_id', bill.id)
      .order('id');
    const productIds = [...new Set((lines || []).map((l) => l.product_id).filter(Boolean))];
    const { data: prods } = productIds.length
      ? await supabase.from('products').select('*').in('id', productIds)
      : { data: [] };
    const prodById = new Map((prods || []).map((pr) => [pr.id, pr]));
    const enriched = (lines || []).map((l) => {
      const pr = prodById.get(l.product_id) || {};
      return { ...l, code: pr.code || '', hs_code: l.hs_code || pr.hs_code || '', uom: l.uom || pr.uom || '', gst_rate: l.gst_rate ?? 18 };
    });
    for (const l of enriched) {
      if (l.id) {
        await supabase.from('bill_items')
          .update({ hs_code: l.hs_code || null, uom: l.uom || null, gst_rate: 18 })
          .eq('id', l.id);
      }
    }
    return NextResponse.json(
      { bill: mapBill({ ...bill, ...fbr }, enriched), shop: await loadShop(supabase) },
      { status: 201 }
    );
  }

  const db = readDb();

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
      hs_code: product.hs_code || '',
      uom: product.uom || '',
      gst_rate: 18,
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
    ...fbrFields(body),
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


// Edit buyer / FBR details on an existing bill (amounts never change here).
export async function PUT(request) {
  const body = await request.json().catch(() => ({}));
  const id = Number(body.id);
  if (!id) return NextResponse.json({ error: 'Bill id is required' }, { status: 400 });
  const fields = {
    customer: String(body.customer || '').trim(),
    buyer_ntn: String(body.buyer_ntn || '').trim(),
    buyer_address: String(body.buyer_address || '').trim(),
    procurement_ref: String(body.procurement_ref || '').trim(),
    ...fbrFields(body),
  };
  if (isSupabaseMode()) {
    const { supabase, error: authError } = await requireMember();
    if (authError) return NextResponse.json(authError.body, { status: authError.status });
    let { data: bill, error: dbError } = await supabase
      .from('bills').update(fields).eq('id', id).select().maybeSingle();
    if (dbError && /column|schema cache/i.test(dbError.message || '')) {
      const legacy = {
        customer: fields.customer, buyer_ntn: fields.buyer_ntn,
        buyer_address: fields.buyer_address, procurement_ref: fields.procurement_ref,
      };
      ({ data: bill, error: dbError } = await supabase
        .from('bills').update(legacy).eq('id', id).select().maybeSingle());
      if (!dbError && bill) bill = { ...bill, ...fields };
    }
    if (dbError) return NextResponse.json({ error: dbError.message }, { status: 500 });
    if (!bill) return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
    const { data: lines } = await supabase
      .from('bill_items').select('*').eq('bill_id', id).order('id');
    return NextResponse.json({ bill: mapBill(bill, lines), shop: await loadShop(supabase) });
  }
  const db = readDb();
  const bill = db.bills.find((b) => b.id === id);
  if (!bill) return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
  Object.assign(bill, fields);
  writeDb(db);
  return NextResponse.json({ bill, shop: db.shop });
}

// Delete a bill and put its stock back.
export async function DELETE(request) {
  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get('id'));
  if (isSupabaseMode()) {
    const { supabase, error: authError } = await requireMember();
    if (authError) return NextResponse.json(authError.body, { status: authError.status });
    const { data: existing } = await supabase
      .from('bills')
      .select('id')
      .eq('id', id)
      .maybeSingle();
    if (!existing) return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
    const { error: rpcError } = await supabase.rpc('delete_bill', { p_bill_id: id });
    if (rpcError) return NextResponse.json({ error: rpcError.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }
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
