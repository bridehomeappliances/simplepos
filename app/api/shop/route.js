import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/store';

// Shop name/phone/address shown on the invoice header.
export async function PUT(request) {
  const body = await request.json().catch(() => ({}));
  const db = readDb();
  db.shop = {
    name: String(body.name || '').trim() || 'Bride Home Appliances',
    phone: String(body.phone || '').trim(),
    address: String(body.address || '').trim(),
    ntn: String(body.ntn || '').trim(),
  };
  writeDb(db);
  return NextResponse.json({ shop: db.shop });
}
