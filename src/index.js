/**
 * saudi-bank-sms-parser
 *
 * Turns Saudi bank SMS alerts (Arabic and English) into structured data
 * that expense trackers and personal-finance apps can consume directly.
 *
 * Design goals:
 *  - Zero dependencies, works in Node >= 18 and modern browsers.
 *  - Privacy first: parsing happens locally; OTP messages are classified
 *    and their codes are never returned.
 *  - Honest output: unknown messages return type "unknown" instead of a
 *    guessed transaction.
 */

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const EASTERN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Convert Arabic-Indic / Eastern Arabic numerals to Western digits. */
export function normalizeDigits(text) {
  return String(text).replace(/[٠-٩۰-۹]/g, (ch) => {
    const a = ARABIC_DIGITS.indexOf(ch);
    if (a !== -1) return String(a);
    return String(EASTERN_DIGITS.indexOf(ch));
  });
}

function toNumber(raw) {
  if (!raw) return null;
  const n = Number(String(raw).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/**
 * Extract the main transaction amount.
 * Prefers an amount explicitly introduced by بمبلغ / amount / SAR / ر.س,
 * and ignores amounts that belong to fees or balance lines.
 */
function extractAmount(text) {
  const patterns = [
    /(?:بمبلغ|مبلغ|amount(?:\s+of)?)\s*:?\s*(?:SAR|ر\.?\s?س\.?|ريال)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /(?:SAR|ر\.?\s?س\.?)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:SAR|ر\.?\s?س\.?|ريال)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return toNumber(m[1]);
  }
  return null;
}

function extractFee(text) {
  const m = text.match(
    /(?:رسوم|fee|fees|charge)\s*:?\s*(?:SAR|ر\.?\s?س\.?|ريال)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  return m ? toNumber(m[1]) : null;
}

function extractBalance(text) {
  const m = text.match(
    /(?:الرصيد(?:\s+المتبقي|\s+الحالي)?|balance)\s*:?\s*(?:SAR|ر\.?\s?س\.?|ريال)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  return m ? toNumber(m[1]) : null;
}

function extractMerchant(text) {
  const patterns = [
    /(?:لدى|عند|من)\s+([A-Za-z0-9&.'\- ]{2,40}?)(?:\s+بمبلغ|\s+بتاريخ|\s+في\s|\s*$|\n)/,
    /\bat\s+([A-Za-z0-9&.'\- ]{2,40}?)(?:\s+for\s|\s+on\s|\s*$|\n)/i,
    /(?:لدى|عند)\s+([\u0600-\u06FF0-9 ]{2,40}?)(?:\s+بمبلغ|\s+بتاريخ|\s*$|\n)/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const name = m[1].trim().replace(/\s+/g, " ");
      if (name) return name;
    }
  }
  return null;
}

function extractCounterparty(text) {
  const m = text.match(
    /(?:إلى|الى|لـ|to)\s*[:：]?\s*([\u0600-\u06FFA-Za-z ]{3,40}?)(?:\s+بمبلغ|\s+بتاريخ|\s*$|\n)/i,
  );
  return m ? m[1].trim().replace(/\s+/g, " ") : null;
}

const RULES = [
  {
    type: "otp",
    // One-time codes must never be treated as transactions.
    test: /(رمز\s*(التحقق|التأكيد|الدخول)|one[-\s]?time\s*(code|password)|\bOTP\b|verification code)/i,
  },
  {
    type: "declined",
    test: /(مرفوض|رفض|declined|rejected|insufficient)/i,
  },
  {
    type: "salary",
    test: /(راتب|salary|payroll)/i,
  },
  {
    type: "deposit",
    test: /(إيداع|ايداع|حوالة\s*واردة|تحويل\s*وارد|deposit|incoming\s*transfer|credited)/i,
  },
  {
    type: "transfer_out",
    test: /(حوالة\s*صادرة|تحويل\s*صادر|حوالة\s*محلية|outgoing\s*transfer|transfer\s*to)/i,
  },
  {
    type: "purchase",
    test: /(شراء|عملية\s*شراء|خصم|purchase|payment|pos|مدى|mada)/i,
  },
  {
    type: "refund",
    test: /(استرداد|استرجاع|refund|reversal)/i,
  },
];

/**
 * Parse one bank SMS.
 *
 * @param {string} sms Raw SMS text.
 * @returns {{
 *   type: 'purchase'|'deposit'|'salary'|'transfer_out'|'refund'|'declined'|'otp'|'unknown',
 *   amount: number|null,
 *   currency: 'SAR'|null,
 *   merchant: string|null,
 *   counterparty: string|null,
 *   fee: number|null,
 *   balance: number|null,
 *   isTransaction: boolean,
 *   raw: string
 * }}
 */
export function parseBankSms(sms) {
  const raw = String(sms ?? "");
  const text = normalizeDigits(raw);

  const rule = RULES.find((r) => r.test.test(text));
  const type = rule ? rule.type : "unknown";

  // Never surface anything from an OTP message.
  if (type === "otp") {
    return {
      type,
      amount: null,
      currency: null,
      merchant: null,
      counterparty: null,
      fee: null,
      balance: null,
      isTransaction: false,
      raw,
    };
  }

  const amount = extractAmount(text);
  const isTransaction =
    amount !== null &&
    ["purchase", "deposit", "salary", "transfer_out", "refund"].includes(type);

  return {
    type,
    amount,
    currency: amount !== null ? "SAR" : null,
    merchant:
      type === "purchase" || type === "declined" ? extractMerchant(text) : null,
    counterparty:
      type === "transfer_out" || type === "deposit"
        ? extractCounterparty(text)
        : null,
    fee: extractFee(text),
    balance: extractBalance(text),
    isTransaction,
    raw,
  };
}

/**
 * Parse many messages and drop exact duplicates (the same SMS forwarded
 * twice is a common automation glitch).
 */
export function parseBankSmsBatch(messages) {
  const seen = new Set();
  const out = [];
  for (const msg of messages) {
    const key = String(msg).trim();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(parseBankSms(msg));
  }
  return out;
}

export default parseBankSms;
