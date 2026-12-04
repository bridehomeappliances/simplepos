"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Modal from "@/components/Modal";

function money(n) {
  return `Rs. ${Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;
}

function Invoice({ bill, shop }) {
  const date = new Date(bill.created_at);
  return (
    <div className="invoice">
      <div className="shop-name">{shop.name}</div>
      {(shop.address || shop.phone) && (
        <div className="shop-meta">
          {shop.address}
          {shop.address && shop.phone ? " · " : ""}
          {shop.phone}
        </div>
      )}
      <div className="inv-head">
        <span>
          <strong>Invoice:</strong> {bill.number}
          {bill.customer && (
            <>
              <br />
              <strong>Customer:</strong> {bill.customer}
            </>
          )}
        </span>
        <span style={{ textAlign: "right" }}>
          {date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
          <br />
          {date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
        </span>
      </div>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Item</th>
            <th className="num">Price</th>
            <th className="num">Qty</th>
            <th className="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          {bill.items.map((l, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>{l.name}</td>
              <td className="num">{money(l.price)}</td>
              <td className="num">{l.qty}</td>
              <td className="num">{money(l.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="totals">
        <div className="trow"><span>Subtotal</span><span>{money(bill.subtotal)}</span></div>
        {bill.discount > 0 && (
          <div className="trow"><span>Discount</span><span>− {money(bill.discount)}</span></div>
        )}
        <div className="trow grand"><span>Total</span><span>{money(bill.total)}</span></div>
        <div className="trow"><span>Received</span><span>{money(bill.received)}</span></div>
        {bill.change > 0 && (
          <div className="trow"><span>Change</span><span>{money(bill.change)}</span></div>
        )}
        {bill.due > 0 && (
          <div className="trow"><span><strong>Balance due</strong></span><span><strong>{money(bill.due)}</strong></span></div>
        )}
      </div>
      <p className="thanks">Thank you for shopping with us!</p>
    </div>
  );
}

export default function PosPage() {
  const [products, setProducts] = useState([]);
  const [bills, setBills] = useState([]);
  const [shop, setShop] = useState({ name: "My Shop", phone: "", address: "" });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]); // { product_id, qty }
  const [customer, setCustomer] = useState("");
  const [discount, setDiscount] = useState("");
  const [received, setReceived] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [invoice, setInvoice] = useState(null); // { bill, shop }
  const [shopModal, setShopModal] = useState(false);
  const [shopForm, setShopForm] = useState(shop);
  const [confirmDeleteBill, setConfirmDeleteBill] = useState(null);

  const load = useCallback(async () => {
    const [pRes, bRes] = await Promise.all([fetch("/api/products"), fetch("/api/bills")]);
    const pData = await pRes.json();
    const bData = await bRes.json();
    setProducts(pData.products || []);
    setBills(bData.bills || []);
    setShop(pData.shop || bData.shop || shop);
    setLoading(false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const lines = cart
    .map((c) => {
      const p = byId.get(c.product_id);
      if (!p) return null;
      return { product: p, qty: c.qty, amount: Math.round(p.price * c.qty * 100) / 100 };
    })
    .filter(Boolean);

  const subtotal = Math.round(lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
  const discountNum = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const total = Math.round((subtotal - discountNum) * 100) / 100;
  const receivedNum = Math.max(Number(received) || 0, 0);
  const change = Math.round((receivedNum - total) * 100) / 100;

  function addToCart(p) {
    setError("");
    setCart((prev) => {
      const existing = prev.find((c) => c.product_id === p.id);
      const nextQty = (existing?.qty || 0) + 1;
      if (p.stock !== null && nextQty > p.stock) {
        setError(`Only ${p.stock} × ${p.name} in stock`);
        return prev;
      }
      if (existing) return prev.map((c) => (c.product_id === p.id ? { ...c, qty: nextQty } : c));
      return [...prev, { product_id: p.id, qty: 1 }];
    });
  }

  function setQty(productId, qty) {
    const p = byId.get(productId);
    let q = Math.floor(Number(qty));
    if (!Number.isFinite(q) || q < 0) q = 0;
    if (p && p.stock !== null && q > p.stock) {
      setError(`Only ${p.stock} × ${p.name} in stock`);
      q = p.stock;
    }
    setCart((prev) =>
      q === 0
        ? prev.filter((c) => c.product_id !== productId)
        : prev.map((c) => (c.product_id === productId ? { ...c, qty: q } : c))
    );
  }

  async function saveBill() {
    setError("");
    if (lines.length === 0) return setError("Add at least one product to the bill");
    setSaving(true);
    try {
      const res = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer,
          discount: discountNum,
          received: receivedNum,
          items: lines.map((l) => ({ product_id: l.product.id, qty: l.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save the bill");
      setInvoice({ bill: data.bill, shop: data.shop });
      setCart([]);
      setCustomer("");
      setDiscount("");
      setReceived("");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteBill(bill) {
    const res = await fetch(`/api/bills?id=${bill.id}`, { method: "DELETE" });
    if (res.ok) {
      setConfirmDeleteBill(null);
      await load();
    }
  }

  async function saveShop(e) {
    e.preventDefault();
    const res = await fetch("/api/shop", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(shopForm),
    });
    const data = await res.json();
    if (res.ok) {
      setShop(data.shop);
      setShopModal(false);
    }
  }

  const q = search.trim().toLowerCase();
  const shown = products.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || (p.code || "").toLowerCase().includes(q)
  );

  if (invoice) {
    return (
      <>
        <div className="no-print" style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 16, flexWrap: "wrap" }}>
          <button className="btn" onClick={() => window.print()}>🖨 Print Invoice</button>
          <button className="btn secondary" onClick={() => setInvoice(null)}>New Bill</button>
        </div>
        <Invoice bill={invoice.bill} shop={invoice.shop} />
      </>
    );
  }

  return (
    <>
      <h1>POS Billing</h1>
      <p className="sub">
        Tap products to add them to the bill, take payment, and print the invoice.{" "}
        <button
          className="btn secondary small"
          onClick={() => {
            setShopForm(shop);
            setShopModal(true);
          }}
        >
          Shop name on invoice: {shop.name}
        </button>
      </p>

      <div className="pos-grid">
        <section className="card">
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <div className="search">
              <input
                type="search"
                placeholder="Search product by name or code…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search products"
              />
            </div>
          </div>
          {loading ? (
            <p className="empty">Loading products…</p>
          ) : products.length === 0 ? (
            <p className="empty">
              No products yet. <Link href="/products">Add products first</Link>, then come back to billing.
            </p>
          ) : shown.length === 0 ? (
            <p className="empty">No product matches your search.</p>
          ) : (
            <div className="product-grid">
              {shown.map((p) => (
                <button
                  key={p.id}
                  className="product-tile"
                  onClick={() => addToCart(p)}
                  disabled={p.stock === 0}
                >
                  <span className="pname">{p.name}</span>
                  {p.code && <span className="pstock">{p.code}</span>}
                  <span className="pprice">{money(p.price)}</span>
                  <span className="pstock">
                    {p.stock === null ? "In stock" : p.stock === 0 ? "Out of stock" : `${p.stock} in stock`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card" aria-label="Current bill">
          <h2 style={{ margin: "0 0 10px", fontSize: 18 }}>Current Bill</h2>
          {error && <div className="error" role="alert">{error}</div>}
          {lines.length === 0 ? (
            <p className="empty" style={{ padding: "20px 8px" }}>Tap a product to start the bill.</p>
          ) : (
            lines.map((l) => (
              <div className="cart-line" key={l.product.id}>
                <div className="grow">
                  <strong>{l.product.name}</strong>
                  <div style={{ fontSize: 13, color: "var(--muted)" }}>{money(l.product.price)} each</div>
                </div>
                <span className="qty-ctrl">
                  <button aria-label={`Less ${l.product.name}`} onClick={() => setQty(l.product.id, l.qty - 1)}>−</button>
                  <input
                    type="number"
                    min="0"
                    value={l.qty}
                    onChange={(e) => setQty(l.product.id, e.target.value)}
                    aria-label={`Quantity of ${l.product.name}`}
                  />
                  <button aria-label={`More ${l.product.name}`} onClick={() => setQty(l.product.id, l.qty + 1)}>+</button>
                </span>
                <strong style={{ minWidth: 86, textAlign: "right" }}>{money(l.amount)}</strong>
              </div>
            ))
          )}

          <div className="totals">
            <div className="trow"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="trow" style={{ alignItems: "center" }}>
              <label htmlFor="discount">Discount (Rs.)</label>
              <input
                id="discount"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="0"
                style={{ width: 120, minHeight: 40 }}
              />
            </div>
            <div className="trow grand"><span>Total</span><span>{money(total)}</span></div>
            <div className="trow" style={{ alignItems: "center" }}>
              <label htmlFor="received">Received (Rs.)</label>
              <input
                id="received"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={received}
                onChange={(e) => setReceived(e.target.value)}
                placeholder="0"
                style={{ width: 120, minHeight: 40 }}
              />
            </div>
            {receivedNum > 0 && change >= 0 && <div className="change-box">Change to return: {money(change)}</div>}
            {receivedNum > 0 && change < 0 && <div className="due-box">Balance due: {money(Math.abs(change))}</div>}
          </div>

          <label className="field" style={{ marginTop: 12 }}>
            <span>Customer name <small>(optional)</small></span>
            <input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Walk-in customer" />
          </label>

          <button className="btn big" onClick={saveBill} disabled={saving || lines.length === 0}>
            {saving ? "Saving…" : "Save Bill & Make Invoice"}
          </button>
          {lines.length > 0 && (
            <button
              className="btn secondary"
              style={{ width: "100%", marginTop: 8 }}
              onClick={() => {
                setCart([]);
                setDiscount("");
                setReceived("");
                setError("");
              }}
            >
              Clear Bill
            </button>
          )}
        </section>
      </div>

      <section className="card" style={{ marginTop: 16 }}>
        <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Recent Bills</h2>
        {bills.length === 0 ? (
          <p className="empty" style={{ padding: "16px 8px" }}>No bills yet. Your saved bills will appear here for reprinting.</p>
        ) : (
          bills.map((b) => (
            <div className="bill-row" key={b.id}>
              <strong>{b.number}</strong>
              <span style={{ color: "var(--muted)", fontSize: 13 }}>
                {new Date(b.created_at).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" })}
              </span>
              <span>{b.customer || "Walk-in"}</span>
              <span style={{ color: "var(--muted)", fontSize: 13 }}>{b.items.reduce((s, i) => s + i.qty, 0)} items</span>
              <strong style={{ marginLeft: "auto" }}>{money(b.total)}</strong>
              {b.due > 0 && <span className="badge out">Due {money(b.due)}</span>}
              <button className="btn secondary small" onClick={() => setInvoice({ bill: b, shop })}>View / Print</button>
              <button className="btn danger small" onClick={() => setConfirmDeleteBill(b)}>Delete</button>
            </div>
          ))
        )}
      </section>

      {shopModal && (
        <Modal title="Shop details for invoice" onClose={() => setShopModal(false)}>
          <form onSubmit={saveShop}>
            <label className="field">
              <span>Shop name</span>
              <input value={shopForm.name} onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })} required />
            </label>
            <label className="field">
              <span>Phone <small>(optional)</small></span>
              <input value={shopForm.phone} onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })} placeholder="03xx-xxxxxxx" />
            </label>
            <label className="field">
              <span>Address <small>(optional)</small></span>
              <input value={shopForm.address} onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })} placeholder="Shop address" />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setShopModal(false)}>Cancel</button>
              <button type="submit" className="btn">Save</button>
            </div>
          </form>
        </Modal>
      )}

      {confirmDeleteBill && (
        <Modal title="Delete this bill?" onClose={() => setConfirmDeleteBill(null)}>
          <p>
            Delete <strong>{confirmDeleteBill.number}</strong> ({money(confirmDeleteBill.total)})?
            Its stock will be added back.
          </p>
          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setConfirmDeleteBill(null)}>Cancel</button>
            <button className="btn danger" onClick={() => deleteBill(confirmDeleteBill)}>Delete Bill</button>
          </div>
        </Modal>
      )}
    </>
  );
}
