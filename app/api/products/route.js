import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/store';

export async function GET() {
  const db = readDb();
  return NextResponse.json({ products: db.products, shop: db.shop });
}

function cleanProduct(body, existing = {}) {
  const name = String(body.name || '').trim();
  const price = Number(body.price);
  if (!name) return { error: 'Product name is required' };
  if (!Number.isFinite(price) || price < 0) return { error: 'Enter a valid price' };
  let stock = body.stock === '' || body.stock === null || body.stock === undefined
    ? null
    : Number(body.stock);
  if (stock !== null && (!Number.isFinite(stock) || stock < 0)) {
    return { error: 'Stock must be a number (or leave blank for unlimited)' };
  }
  return {
    product: {
      ...existing,
      name,
      code: String(body.code || '').trim(),
      price: Math.round(price * 100) / 100,
      stock: stock === null ? null : Math.floor(stock),
    },
  };
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { product, error } = cleanProduct(body);
  if (error) return NextResponse.json({ error }, { status: 400 });
  const db = readDb();
  product.id = db.nextProductId++;
  db.products.push(product);
  writeDb(db);
  return NextResponse.json({ product }, { status: 201 });
}

export async function PUT(request) {
  const body = await request.json().catch(() => ({}));
  const db = readDb();
  const idx = db.products.findIndex((p) => p.id === Number(body.id));
  if (idx === -1) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  const { product, error } = cleanProduct(body, db.products[idx]);
  if (error) return NextResponse.json({ error }, { status: 400 });
  db.products[idx] = product;
  writeDb(db);
  return NextResponse.json({ product });
}

export async function DELETE(request) {
  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get('id'));
  const db = readDb();
  const before = db.products.length;
  db.products = db.products.filter((p) => p.id !== id);
  if (db.products.length === before) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  }
  writeDb(db);
  return NextResponse.json({ ok: true });
}
