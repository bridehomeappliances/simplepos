import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/store';
import { isSupabaseMode, requireMember } from '@/lib/supabase';
import { SELLER_DEFAULTS, withSellerDefaults } from '@/lib/seller';

// Shop name/phone/address/NTN shown on the invoice.
export async function PUT(request) {
  const body = await request.json().catch(() => ({}));
  const shop = {
    name: String(body.name || '').trim() || SELLER_DEFAULTS.name,
    phone: String(body.phone || '').trim(),
    address: String(body.address || '').trim(),
    ntn: String(body.ntn || '').trim(),
    strn: String(body.strn || '').trim(),
    cnic: String(body.cnic || '').trim(),
    province: String(body.province || '').trim(),
    software_reg_no: String(body.software_reg_no || '').trim(),
  };
  if (isSupabaseMode()) {
    const { supabase, error: authError } = await requireMember();
    if (authError) return NextResponse.json(authError.body, { status: authError.status });
    let { data, error: dbError } = await supabase
      .from('shop_settings')
      .upsert({ id: 1, ...shop, updated_at: new Date().toISOString() })
      .select()
      .single();
    if (dbError && /column|schema cache/i.test(dbError.message || '')) {
      // FBR columns not migrated yet: save the legacy fields so the
      // shop form never breaks before the SQL is run.
      const legacy = { name: shop.name, phone: shop.phone, address: shop.address, ntn: shop.ntn };
      ({ data, error: dbError } = await supabase
        .from('shop_settings')
        .upsert({ id: 1, ...legacy, updated_at: new Date().toISOString() })
        .select()
        .single());
      if (!dbError) return NextResponse.json({ shop, warning: 'Run the FBR SQL to save STRN/CNIC/province permanently' });
    }
    if (dbError) return NextResponse.json({ error: dbError.message }, { status: 500 });
    return NextResponse.json({
      shop: withSellerDefaults(data),
    });
  }
  const db = readDb();
  db.shop = shop;
  writeDb(db);
  return NextResponse.json({ shop: db.shop });
}
