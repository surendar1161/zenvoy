import { describe, expect, it } from "vitest";
import { advanceError, amountCollected, balanceDue, cleanInvoiceDetails, isValidUpiId, paymentDetailRows } from "@/lib/invoice-payments";
import { cloneInvoiceData, type InvoiceRow } from "@/lib/recurring";
import { renderInvoicePdf } from "@/lib/pdf/render";

// Advance paid, balance due and bank details on invoices (update-36). No database needed.

const details = {
  phone: "+91 90000 00000", address: "12 Test Street\nChennai", account_name: "Test Studio",
  bank_name: "Test Bank", account_number: "000111222333", bank_code: "test0001234", upi_id: "studio@testbank",
};
const invoice = {
  invoice_number: "INV-0001", title: "Logo design",
  line_items: [{ description: "Logo", quantity: 1, unit_price: 10000, amount: 10000 }],
  subtotal: 10000, tax_rate: 0, tax_amount: 0, discount: 0, total: 10000, currency: "INR",
  status: "sent", due_date: null, paid_at: null, notes: null, footer: null,
  is_recurring: false, recurrence: null, created_at: "2026-12-29T00:00:00Z", clients: null,
};
const me = { full_name: "Test Owner", email: "owner@example.com", company: "" };
const pdf = (over: object) => renderInvoicePdf({ ...invoice, ...over }, me).toString("latin1");

describe("balance and collected amounts", () => {
  it("subtracts the advance, without float dust", () => {
    expect(balanceDue({ total: 10000, status: "sent", amount_paid: 4000 })).toBe(6000);
    expect(balanceDue({ total: 0.3, status: "sent", amount_paid: 0.1 })).toBe(0.2);
  });
  it("owes nothing once paid, and never goes below zero", () => {
    expect(balanceDue({ total: 100, status: "paid", amount_paid: 40 })).toBe(0);
    expect(balanceDue({ total: 100, status: "sent", amount_paid: 150 })).toBe(0);
  });
  it("works on rows without the new column", () => {
    expect(balanceDue({ total: 100, status: "sent" })).toBe(100);
    expect(amountCollected({ total: 100, status: "sent" })).toBe(0);
  });
  it("counts advances as collected, a paid invoice once, a cancelled one never", () => {
    expect(amountCollected({ total: 100, status: "sent", amount_paid: 40 })).toBe(40);
    expect(amountCollected({ total: 100, status: "paid", amount_paid: 40 })).toBe(100);
    expect(amountCollected({ total: 100, status: "cancelled", amount_paid: 40 })).toBe(0);
  });
  it("rejects an advance that is negative, not a number or above the total", () => {
    expect(advanceError(-1, 100)).toBeTruthy();
    expect(advanceError(NaN, 100)).toBeTruthy();
    expect(advanceError(100.01, 100)).toBeTruthy();
    expect(advanceError(100, 100)).toBeNull();
    expect(advanceError(0, 100)).toBeNull();
  });
});

describe("saved details", () => {
  it("returns null for empty or malformed data", () => {
    for (const v of [null, "x", [], {}, { phone: "  " }, { phone: 5 }]) expect(cleanInvoiceDetails(v)).toBeNull();
  });
  it("drops unknown keys, caps length and tidies the bank code", () => {
    const d = cleanInvoiceDetails({ ...details, bank_code: "test 0001234", bank_name: "x".repeat(500), extra: "no" })!;
    expect(d).not.toHaveProperty("extra");
    expect(d.bank_name.length).toBe(120);
    expect(d.bank_code).toBe("TEST0001234");
  });
  it("names the code IFSC only when it looks like one, and hides empty rows", () => {
    expect(paymentDetailRows(details).map(r => r.label)).toContain("IFSC code");
    expect(paymentDetailRows({ bank_code: "TESTGB2L" })).toEqual([{ label: "Bank code", value: "TESTGB2L" }]);
    expect(paymentDetailRows({ phone: "123" })).toEqual([]);
  });
  it("checks UPI IDs", () => {
    expect(isValidUpiId("")).toBe(true);
    expect(isValidUpiId("studio@testbank")).toBe(true);
    expect(isValidUpiId("studio")).toBe(false);
    expect(isValidUpiId("a b@bank")).toBe(false);
  });
});

describe("invoice PDF", () => {
  it("prints the project, advance, balance, sender contact and bank details", () => {
    const out = pdf({ amount_paid: 4000, payment_details: details });
    for (const t of ["Logo design", "Advance paid:", "Balance due: INR 6,000.00", "+91 90000 00000", "Chennai", "000111222333", "IFSC code: TEST0001234", "UPI ID: studio@testbank"]) expect(out).toContain(t);
  });
  it("stays clean without them, and hides the balance once paid", () => {
    expect(pdf({})).not.toMatch(/Advance paid|Balance due|Payment details/);
    expect(pdf({ status: "paid", amount_paid: 4000 })).not.toContain("Balance due");
  });
});

describe("recurring invoices", () => {
  const src = { ...invoice, id: "a", user_id: "u", client_id: null, payment_link: null, next_invoice_at: null, recurring_series_id: null } as unknown as InvoiceRow;
  it("copies the bank details but not the advance", () => {
    const c = cloneInvoiceData({ ...src, payment_details: details, amount_paid: 4000 } as InvoiceRow, "INV-0002");
    expect(c.payment_details).toEqual(details);
    expect(c).not.toHaveProperty("amount_paid");
  });
  it("adds no new column when there are no details", () => {
    expect(cloneInvoiceData(src, "INV-0002")).not.toHaveProperty("payment_details");
  });
});
