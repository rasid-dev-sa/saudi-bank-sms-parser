# saudi-bank-sms-parser

Parse Saudi bank SMS alerts — in Arabic and English — into structured JSON
for expense trackers and personal-finance apps.

مكتبة صغيرة بدون أي اعتماديات، تحوّل رسائل تنبيهات البنوك السعودية
(بالعربية والإنجليزية) إلى بيانات منظمة تقدر تطبيقات تتبّع المصروفات
تستخدمها مباشرة.

## Why

Bank SMS alerts are still the most reliable, real-time source of transaction
data for many users in Saudi Arabia, yet every developer who builds a
personal-finance tool ends up rewriting the same fragile Arabic/English
parsing logic: purchases, salary deposits, transfers, fees, declined
transactions, Arabic-Indic numerals, and — critically — making sure OTP
messages are never treated as transactions. This library packages that logic
once, with tests, so apps can build on it.

## Install

```bash
npm install saudi-bank-sms-parser
```

## Usage

```js
import { parseBankSms } from "saudi-bank-sms-parser";

parseBankSms("عملية شراء بمبلغ 25.00 ر.س لدى Example Cafe");
// {
//   type: "purchase",
//   amount: 25,
//   currency: "SAR",
//   merchant: "Example Cafe",
//   counterparty: null,
//   fee: null,
//   balance: null,
//   isTransaction: true,
//   raw: "عملية شراء بمبلغ 25.00 ر.س لدى Example Cafe"
// }

parseBankSms("تم إيداع راتب بمبلغ 5,000.00 ر.س");
// { type: "salary", amount: 5000, isTransaction: true, ... }

parseBankSms("رمز التحقق 123456 لا تشاركه مع أحد");
// { type: "otp", amount: null, isTransaction: false, ... }
// OTP codes are classified and never returned.
```

Batch parsing with duplicate removal (the same SMS forwarded twice is a
common automation glitch):

```js
import { parseBankSmsBatch } from "saudi-bank-sms-parser";

const results = parseBankSmsBatch(messages);
```

## Supported message types

| Type           | Meaning                          |
| -------------- | -------------------------------- |
| `purchase`     | Card / POS / online purchase     |
| `salary`       | Salary deposit                   |
| `deposit`      | Incoming transfer or deposit     |
| `transfer_out` | Outgoing transfer (with fee)     |
| `refund`       | Refund / reversal                |
| `declined`     | Declined transaction             |
| `otp`          | One-time code — never a transaction |
| `unknown`      | Not recognized; nothing is guessed |

Arabic-Indic numerals (٠١٢٣٤٥٦٧٨٩) are normalized automatically.

## Privacy

- Parsing happens entirely locally. Nothing is sent anywhere.
- OTP messages are classified and their codes are never included in output.
- **Never commit real SMS messages** to issues, tests, or pull requests.
  All examples in this repository are synthetic. If you report a parsing
  bug, redact account numbers, balances, names, and amounts first.

## Contributing

New bank formats and message templates are very welcome — see
[CONTRIBUTING.md](CONTRIBUTING.md). Please use synthetic examples only.

## Disclaimer

This is an independent open-source project. It is not affiliated with,
endorsed by, or connected to any bank. Message formats change over time;
always verify parsed results before using them for financial decisions.

## License

[MIT](LICENSE)
