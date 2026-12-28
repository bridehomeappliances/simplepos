"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Modal from "@/components/Modal";
import { amountInWords } from "@/lib/words";
import { exportFbr } from "@/lib/fbr-export";
import { SELLER_DEFAULTS, withSellerDefaults } from "@/lib/seller";

function money(n) {
  return `Rs. ${Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;
}

function plain(n) {
  return Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
}

const INVOICE_NAME = "Nasir and Sons"; // stylish heading; seller block shows the registered name

function Invoice({ bill, shop }) {
  const date = new Date(bill.created_at);
  const dateStr = date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const timeStr = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const dash = (v) => (v && String(v).trim() ? v : "—");
  const fillerCount = Math.max(0, 4 - bill.items.length);
  const taxable = Math.max(0, (bill.subtotal || 0) - (bill.discount || 0));
  return (
    <div className="invoice">
      <div className="inv-reg-name">Nasir <span>and</span> Sons</div>
      <div className="inv-doc-title">Sales Tax Invoice</div>

      <div className="inv-meta inv-meta-4">
        <div>
          <div className="k">Invoice No.</div>
          <div className="v">{bill.number}</div>
        </div>
        <div>
          <div className="k">Invoice Date</div>
          <div className="v">{dateStr}</div>
        </div>
        <div>
          <div className="k">Invoice Time</div>
          <div className="v">{timeStr}</div>
        </div>
        <div>
          <div className="k">Invoice Type</div>
          <div className="v">{bill.invoice_type || "Sale Invoice"}</div>
        </div>
      </div>
      <div className="inv-meta inv-meta-2">
        <div>
          <div className="k">FBR Invoice No.</div>
          <div className="v">{dash(bill.fbr_invoice_number)}</div>
        </div>
        <div>
          <div className="k">Procurement / Reference No.</div>
          <div className="v">{dash(bill.procurement_ref)}</div>
        </div>
      </div>

      <div className="inv-tab">SELLER / BUYER DETAILS</div>
      <div className="inv-tab-rule" />
      <div className="inv-parties">
        <div>
          <div className="ph">Seller</div>
          <div className="pb">
            <div className="pname">{withSellerDefaults(shop).name}</div>
            <div>NTN: {dash(withSellerDefaults(shop).ntn)}</div>
            <div>STRN (GST No.): {dash(withSellerDefaults(shop).strn)}</div>
            <div>CNIC: {dash(withSellerDefaults(shop).cnic)}</div>
            <div>Province: {dash(withSellerDefaults(shop).province)}</div>
            <div>Address: {dash(withSellerDefaults(shop).address)}</div>
            <div>Contact: {dash(shop.phone)}</div>
          </div>
        </div>
        <div>
          <div className="ph">Buyer</div>
          <div className="pb">
            <div className="pname">{bill.customer || "Walk-in Customer"}</div>
            <div>NTN: {dash(bill.buyer_ntn)}</div>
            <div>STRN: {dash(bill.buyer_strn)}</div>
            <div>CNIC: {dash(bill.buyer_cnic)}</div>
            <div>Province: {dash(bill.buyer_province)}</div>
            <div>Address: {dash(bill.buyer_address)}</div>
            <div>Registration Type: {bill.buyer_registration_type || (bill.buyer_ntn || bill.buyer_strn ? "Registered" : "Unregistered")}</div>
          </div>
        </div>
      </div>

      <div className="inv-tab">ITEM DETAILS</div>
      <div className="inv-tab-rule" />
      <table className="inv-items inv-items-fbr">
        <thead>
          <tr>
            <th style={{ width: 30 }}>#</th>
            <th>Item Description</th>
            <th style={{ width: 74 }}>HS Code</th>
            <th style={{ width: 48 }}>UoM</th>
            <th style={{ width: 42 }}>Qty</th>
            <th style={{ width: 72 }}>Rate</th>
            <th style={{ width: 82 }}>Value Excl. GST</th>
            <th style={{ width: 48 }}>GST %</th>
            <th style={{ width: 72 }}>GST Amount</th>
            <th style={{ width: 82 }}>Total Incl. GST</th>
          </tr>
        </thead>
        <tbody>
          {bill.items.map((l, i) => {
            const gstAmt = l.gst ?? Math.round(l.amount * 0.18);
            return (
              <tr key={i}>
                <td className="c">{i + 1}</td>
                <td>{l.name}{l.code ? <div className="inv-item-code">{l.code}</div> : null}</td>
                <td className="c">{dash(l.hs_code)}</td>
                <td className="c">{dash(l.uom)}</td>
                <td className="c">{l.qty}</td>
                <td className="r">{plain(l.price)}</td>
                <td className="r">{plain(l.amount)}</td>
                <td className="c">{l.gst_rate ?? 18}%</td>
                <td className="r">{plain(gstAmt)}</td>
                <td className="r">{plain(l.total ?? l.amount + gstAmt)}</td>
              </tr>
            );
          })}
          {Array.from({ length: fillerCount }).map((_, i) => (
            <tr key={`f${i}`} aria-hidden="true">
              <td>&nbsp;</td><td /><td /><td /><td /><td /><td /><td /><td /><td />
            </tr>
          ))}
          <tr className="tot">
            <td colSpan={6} />
            <td className="tlabel" colSpan={3}>Subtotal (Excl. GST)</td>
            <td className="tval">{plain(bill.subtotal)}</td>
          </tr>
          {bill.discount > 0 && (
            <tr className="tot">
              <td colSpan={6} />
              <td className="tlabel" colSpan={3}>Discount</td>
              <td className="tval">− {plain(bill.discount)}</td>
            </tr>
          )}
          <tr className="tot">
            <td colSpan={6} />
            <td className="tlabel" colSpan={3}>Taxable Value</td>
            <td className="tval">{plain(taxable)}</td>
          </tr>
          <tr className="tot">
            <td colSpan={6} />
            <td className="tlabel" colSpan={3}>GST Total (18%)</td>
            <td className="tval">{plain(bill.gst ?? 0)}</td>
          </tr>
          <tr className="tot">
            <td colSpan={6} />
            <td className="glabel" colSpan={3}>Grand Total (Incl. GST)</td>
            <td className="gval">{plain(bill.total)}</td>
          </tr>
        </tbody>
      </table>

      <p className="inv-words">
        <strong>Amount in Words:</strong> {amountInWords(bill.total)}
      </p>
      <p className="inv-pay">
        Received: {money(bill.received)}
        {bill.change > 0 ? ` · Change: ${money(bill.change)}` : ""}
        {bill.due > 0 ? ` · Balance due: ${money(bill.due)}` : ""}
      </p>

      <div className="inv-fbr">
        <div className="inv-fbr-text">
          <div><strong>FBR Invoice No.:</strong> {dash(bill.fbr_invoice_number)}</div>
          {shop.software_reg_no ? <div><strong>Software Reg. No.:</strong> {shop.software_reg_no}</div> : null}
        </div>
      </div>

      <div className="inv-foot" aria-hidden="true" />
    </div>
  );
}

export default function PosPage() {
  const [products, setProducts] = useState([]);
  const [bills, setBills] = useState([]);
  const [shop, setShop] = useState({ ...SELLER_DEFAULTS });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]); // { product_id, qty }
  const [customer, setCustomer] = useState("");
  const [buyerNtn, setBuyerNtn] = useState("");
  const [buyerStrn, setBuyerStrn] = useState("");
  const [buyerCnic, setBuyerCnic] = useState("");
  const [buyerProvince, setBuyerProvince] = useState("");
  const [buyerRegType, setBuyerRegType] = useState("Unregistered");
  const [buyerAddress, setBuyerAddress] = useState("");
  const [fbrInvoiceNumber, setFbrInvoiceNumber] = useState("");
  const [procurementRef, setProcurementRef] = useState("");
  const [discount, setDiscount] = useState("");
  const [received, setReceived] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [invoice, setInvoice] = useState(null); // { bill, shop }
  const [shopModal, setShopModal] = useState(false);
  const [shopForm, setShopForm] = useState(shop);
  const [confirmDeleteBill, setConfirmDeleteBill] = useState(null);
  const [fbrEditBill, setFbrEditBill] = useState(null);
  const [fbrForm, setFbrForm] = useState({});
  const [shopSaving, setShopSaving] = useState(false);
  const [fbrSaving, setFbrSaving] = useState(false);
  const savingRef = useRef(false);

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
  const taxable = Math.round((subtotal - discountNum) * 100) / 100;
  const gstFactor = subtotal > 0 ? taxable / subtotal : 0;
  const gstNum = lines.reduce(
    (s, l) => s + Math.round(l.amount * gstFactor * 0.18),
    0
  );
  const total = Math.round((taxable + gstNum) * 100) / 100;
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
    if (savingRef.current) return;
    setError("");
    if (lines.length === 0) return setError("Add at least one product to the bill");
    savingRef.current = true;
    setSaving(true);
    try {
      const res = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer,
          buyer_ntn: buyerNtn,
          buyer_strn: buyerStrn,
          buyer_cnic: buyerCnic,
          buyer_province: buyerProvince,
          buyer_registration_type: buyerRegType,
          buyer_address: buyerAddress,
          fbr_invoice_number: fbrInvoiceNumber,
          procurement_ref: procurementRef,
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
      setBuyerNtn("");
      setBuyerStrn("");
      setBuyerCnic("");
      setBuyerProvince("");
      setBuyerRegType("Unregistered");
      setBuyerAddress("");
      setFbrInvoiceNumber("");
      setProcurementRef("");
      setDiscount("");
      setReceived("");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      savingRef.current = false;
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
    if (shopSaving) return;
    setShopSaving(true);
    try {
    const res = await fetch("/api/shop", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(shopForm),
    });
    const data = await res.json();
    if (res.ok) {
      setShop(data.shop);
      setShopModal(false);
    } else {
      setError(data.error || "Could not save shop details");
    }
    } finally {
      setShopSaving(false);
    }
  }

  function openFbrEdit(b) {
    setFbrForm({
      customer: b.customer || "",
      buyer_ntn: b.buyer_ntn || "",
      buyer_strn: b.buyer_strn || "",
      buyer_cnic: b.buyer_cnic || "",
      buyer_province: b.buyer_province || "",
      buyer_registration_type: b.buyer_registration_type || "Unregistered",
      buyer_address: b.buyer_address || "",
      procurement_ref: b.procurement_ref || "",
      fbr_invoice_number: b.fbr_invoice_number || "",
    });
    setFbrEditBill(b);
  }

  async function saveFbrEdit(e) {
    e.preventDefault();
    if (fbrSaving || !fbrEditBill) return;
    setFbrSaving(true);
    try {
      const res = await fetch("/api/bills", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: fbrEditBill.id, ...fbrForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save FBR details");
      setFbrEditBill(null);
      await load();
      setInvoice({ bill: data.bill, shop });
    } catch (err) {
      setError(err.message);
    } finally {
      setFbrSaving(false);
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
          <button className="btn secondary" onClick={() => exportFbr(invoice.bill, invoice.shop, "json")}>Export for FBR Upload (JSON)</button>
          <button className="btn secondary" onClick={() => exportFbr(invoice.bill, invoice.shop, "csv")}>Export for FBR Upload (Excel/CSV)</button>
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
            <div className="trow"><span>GST (18%)</span><span>{money(gstNum)}</span></div>
            <div className="trow grand"><span>Grand Total</span><span>{money(total)}</span></div>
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
          <div className="grid-2">
            <label className="field">
              <span>Buyer NTN <small>(optional)</small></span>
              <input value={buyerNtn} onChange={(e) => setBuyerNtn(e.target.value)} placeholder="—" />
            </label>
            <label className="field">
              <span>Buyer STRN <small>(optional)</small></span>
              <input value={buyerStrn} onChange={(e) => setBuyerStrn(e.target.value)} placeholder="—" />
            </label>
            <label className="field">
              <span>Buyer CNIC <small>(optional)</small></span>
              <input value={buyerCnic} onChange={(e) => setBuyerCnic(e.target.value)} placeholder="—" />
            </label>
            <label className="field">
              <span>Buyer Province <small>(optional)</small></span>
              <input value={buyerProvince} onChange={(e) => setBuyerProvince(e.target.value)} placeholder="e.g. Punjab" />
            </label>
            <label className="field">
              <span>Buyer Registration Type</span>
              <select value={buyerRegType} onChange={(e) => setBuyerRegType(e.target.value)}>
                <option>Unregistered</option>
                <option>Registered</option>
              </select>
            </label>
            <label className="field">
              <span>Procurement / Ref. No. <small>(optional)</small></span>
              <input value={procurementRef} onChange={(e) => setProcurementRef(e.target.value)} placeholder="—" />
            </label>
          </div>
          <label className="field">
            <span>Buyer address <small>(optional)</small></span>
            <input value={buyerAddress} onChange={(e) => setBuyerAddress(e.target.value)} placeholder="—" />
          </label>
          <label className="field">
            <span>FBR Invoice No. <small>(optional — add after manual FBR portal upload)</small></span>
            <input value={fbrInvoiceNumber} onChange={(e) => setFbrInvoiceNumber(e.target.value)} placeholder="—" />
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
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Recent Bills</h2>
          {bills.length > 0 && (<>
            <button className="btn secondary small" onClick={() => exportFbr(bills, shop, "json")}>Export All for FBR Upload (JSON)</button>
            <button className="btn secondary small" onClick={() => exportFbr(bills, shop, "csv")}>Export All for FBR Upload (Excel/CSV)</button>
          </>)}
        </div>
        <p style={{ color: "var(--muted)", fontSize: 13, margin: "0 0 8px" }}>No FBR API link — download the export file and upload it manually on the FBR portal.</p>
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
              <button className="btn secondary small" onClick={() => openFbrEdit(b)}>Edit FBR Details</button>
              <button className="btn secondary small" onClick={() => exportFbr(b, shop, "json")}>FBR JSON</button>
              <button className="btn secondary small" onClick={() => exportFbr(b, shop, "csv")}>FBR Excel/CSV</button>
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
            <div className="grid-2">
              <label className="field">
                <span>Seller NTN <small>(optional)</small></span>
                <input value={shopForm.ntn || ""} onChange={(e) => setShopForm({ ...shopForm, ntn: e.target.value })} placeholder="—" />
              </label>
              <label className="field">
                <span>Seller STRN <small>(optional)</small></span>
                <input value={shopForm.strn || ""} onChange={(e) => setShopForm({ ...shopForm, strn: e.target.value })} placeholder="—" />
              </label>
              <label className="field">
                <span>Seller CNIC <small>(optional)</small></span>
                <input value={shopForm.cnic || ""} onChange={(e) => setShopForm({ ...shopForm, cnic: e.target.value })} placeholder="—" />
              </label>
              <label className="field">
                <span>Province <small>(optional)</small></span>
                <input value={shopForm.province || ""} onChange={(e) => setShopForm({ ...shopForm, province: e.target.value })} placeholder="e.g. Punjab" />
              </label>
            </div>
            <label className="field">
              <span>FBR Software Reg. No. <small>(optional)</small></span>
              <input value={shopForm.software_reg_no || ""} onChange={(e) => setShopForm({ ...shopForm, software_reg_no: e.target.value })} placeholder="—" />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setShopModal(false)}>Cancel</button>
              <button type="submit" className="btn" disabled={shopSaving}>{shopSaving ? "Saving…" : "Save"}</button>
            </div>
          </form>
        </Modal>
      )}


      {fbrEditBill && (
        <Modal title={`Edit FBR Details — ${fbrEditBill.number}`} onClose={() => setFbrEditBill(null)}>
          <form onSubmit={saveFbrEdit}>
            <label className="field">
              <span>Buyer name</span>
              <input value={fbrForm.customer || ""} onChange={(e) => setFbrForm({ ...fbrForm, customer: e.target.value })} placeholder="Walk-in customer" />
            </label>
            <div className="grid-2">
              <label className="field"><span>Buyer NTN</span>
                <input value={fbrForm.buyer_ntn || ""} onChange={(e) => setFbrForm({ ...fbrForm, buyer_ntn: e.target.value })} placeholder="—" /></label>
              <label className="field"><span>Buyer STRN</span>
                <input value={fbrForm.buyer_strn || ""} onChange={(e) => setFbrForm({ ...fbrForm, buyer_strn: e.target.value })} placeholder="—" /></label>
              <label className="field"><span>Buyer CNIC</span>
                <input value={fbrForm.buyer_cnic || ""} onChange={(e) => setFbrForm({ ...fbrForm, buyer_cnic: e.target.value })} placeholder="—" /></label>
              <label className="field"><span>Buyer Province</span>
                <input value={fbrForm.buyer_province || ""} onChange={(e) => setFbrForm({ ...fbrForm, buyer_province: e.target.value })} placeholder="e.g. Punjab" /></label>
              <label className="field"><span>Registration Type</span>
                <select value={fbrForm.buyer_registration_type || "Unregistered"} onChange={(e) => setFbrForm({ ...fbrForm, buyer_registration_type: e.target.value })}>
                  <option>Unregistered</option><option>Registered</option>
                </select></label>
              <label className="field"><span>Procurement / Ref. No.</span>
                <input value={fbrForm.procurement_ref || ""} onChange={(e) => setFbrForm({ ...fbrForm, procurement_ref: e.target.value })} placeholder="—" /></label>
            </div>
            <label className="field"><span>Buyer address</span>
              <input value={fbrForm.buyer_address || ""} onChange={(e) => setFbrForm({ ...fbrForm, buyer_address: e.target.value })} placeholder="—" /></label>
            <label className="field"><span>FBR Invoice No.</span>
              <input value={fbrForm.fbr_invoice_number || ""} onChange={(e) => setFbrForm({ ...fbrForm, fbr_invoice_number: e.target.value })} placeholder="—" /></label>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setFbrEditBill(null)}>Cancel</button>
              <button type="submit" className="btn" disabled={fbrSaving}>{fbrSaving ? "Saving…" : "Save & View Invoice"}</button>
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
