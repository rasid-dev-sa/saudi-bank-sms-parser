import test from "node:test";
import assert from "node:assert/strict";
import { parseBankSms, parseBankSmsBatch, normalizeDigits } from "../src/index.js";

// All messages below are synthetic examples written for this project.
// They contain no real account data.

test("parses an Arabic purchase", () => {
  const r = parseBankSms("عملية شراء بمبلغ 25.00 ر.س لدى Example Cafe");
  assert.equal(r.type, "purchase");
  assert.equal(r.amount, 25);
  assert.equal(r.currency, "SAR");
  assert.equal(r.merchant, "Example Cafe");
  assert.equal(r.isTransaction, true);
});

test("parses an English purchase", () => {
  const r = parseBankSms("Purchase SAR 120.00 at EXAMPLE STORE");
  assert.equal(r.type, "purchase");
  assert.equal(r.amount, 120);
  assert.equal(r.merchant, "EXAMPLE STORE");
});

test("parses Arabic-Indic numerals", () => {
  assert.equal(normalizeDigits("٤٤٫٥٠"), "44٫50");
  const r = parseBankSms("عملية شراء بمبلغ ٢٥ ر.س لدى مقهى");
  assert.equal(r.amount, 25);
});

test("detects salary deposits", () => {
  const r = parseBankSms("تم إيداع راتب بمبلغ 5,000.00 ر.س");
  assert.equal(r.type, "salary");
  assert.equal(r.amount, 5000);
});

test("detects incoming deposits", () => {
  const r = parseBankSms("حوالة واردة بمبلغ 50.00 ر.س");
  assert.equal(r.type, "deposit");
  assert.equal(r.amount, 50);
});

test("detects outgoing transfers with fees", () => {
  const r = parseBankSms("حوالة محلية بمبلغ 1,000.00 ر.س رسوم 0.50 ر.س");
  assert.equal(r.type, "transfer_out");
  assert.equal(r.amount, 1000);
  assert.equal(r.fee, 0.50);
});

test("declined transactions are not transactions", () => {
  const r = parseBankSms("عملية مرفوضة بمبلغ 200.00 ر.س لدى Store");
  assert.equal(r.type, "declined");
  assert.equal(r.isTransaction, false);
});

test("OTP messages never leak codes or amounts", () => {
  const r = parseBankSms("رمز التحقق 123456 لتحويل بمبلغ 1,000 ر.س لا تشاركه مع أحد");
  assert.equal(r.type, "otp");
  assert.equal(r.amount, null);
  assert.equal(r.isTransaction, false);
});

test("unknown messages stay unknown", () => {
  const r = parseBankSms("شكرًا لتعاملكم معنا");
  assert.equal(r.type, "unknown");
  assert.equal(r.amount, null);
});

test("batch parsing removes exact duplicates", () => {
  const msg = "عملية شراء بمبلغ 10.00 ر.س لدى Cafe";
  const out = parseBankSmsBatch([msg, msg, "حوالة واردة بمبلغ 5.00 ر.س"]);
  assert.equal(out.length, 2);
});
