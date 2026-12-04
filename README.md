# Bride Home Appliances — Products & POS

A simple billing system for Bride Home Appliances with only two modules:

1. **Products** — add, edit and delete products (name, price, optional code and stock).
2. **POS Billing** — tap products to build a bill, add discount, take payment,
   and print the invoice. Recent bills can be reprinted or deleted
   (deleting a bill puts its stock back).

## Run it

```bash
npm install
npm run build
npm start
```

Then open http://localhost:3000 — it opens on POS Billing.

No database setup: data is saved in `data/db.json` (created automatically
with a few demo products). Delete that file to reset everything.

## Notes

- Stock is optional: leave it blank for unlimited. When stock is set, a bill
  reduces it and the POS will not sell more than what is in stock.
- The shop name, phone and address on the invoice can be changed from the
  POS page ("Shop name on invoice" button).
- If the customer pays less than the total, the invoice shows the balance due.

## Live mode (Supabase + login)

Without Supabase env values the app runs in local demo mode (JSON file,
no login). For the secure live version:

1. Create a Supabase project and run the setup SQL (tables, security,
   bill functions) in the SQL Editor.
2. In Supabase: Authentication -> Users -> Add user (email + password),
   then run the "make admin" query from the SQL file with that user's UUID.
   Only users with a profile row can access any data.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (see `.env.example`) locally in `.env.local` or in Vercel's
   Environment Variables, then deploy. Every page requires sign-in.
