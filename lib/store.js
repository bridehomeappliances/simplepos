import fs from 'node:fs';
import path from 'node:path';

// Simple JSON file store. One file, atomic writes (write temp + rename),
// so the system runs anywhere with zero database setup.
const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function seed() {
  return {
    shop: { name: 'Bride Home Appliances', phone: '', address: '', ntn: '' },
    nextProductId: 5,
    nextBillId: 1,
    products: [
      { id: 1, name: 'Sugar 1kg', code: 'SUG-1', price: 180, stock: 50 },
      { id: 2, name: 'Rice 5kg', code: 'RICE-5', price: 1450, stock: 20 },
      { id: 3, name: 'Cooking Oil 1L', code: 'OIL-1', price: 620, stock: 30 },
      { id: 4, name: 'Tea 200g', code: 'TEA-200', price: 450, stock: null },
    ],
    bills: [],
  };
}

export function readDb() {
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const db = JSON.parse(raw);
    if (!db.shop) db.shop = { name: 'Bride Home Appliances', phone: '', address: '', ntn: '' };
    if (!Array.isArray(db.products)) db.products = [];
    if (!Array.isArray(db.bills)) db.bills = [];
    return db;
  } catch {
    const db = seed();
    writeDb(db);
    return db;
  }
}

export function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

export function money(n) {
  return `Rs. ${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
}
