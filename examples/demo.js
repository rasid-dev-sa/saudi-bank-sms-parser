import { parseBankSmsBatch } from "../src/index.js";

const messages = [
  "عملية شراء بمبلغ 25.00 ر.س لدى Example Cafe",
  "Purchase SAR 120.00 at EXAMPLE STORE",
  "تم إيداع راتب بمبلغ 5,000.00 ر.س",
  "حوالة واردة بمبلغ 50.00 ر.س",
  "عملية مرفوضة بمبلغ 200.00 ر.س لدى Store",
  "رمز التحقق 123456 لا تشاركه مع أحد",
];

for (const result of parseBankSmsBatch(messages)) {
  console.log(JSON.stringify(result, null, 2));
}
