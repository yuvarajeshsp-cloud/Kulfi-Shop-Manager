import { z } from "zod";
export const languages = {
  "en-IN": "English",
  "ta-IN": "தமிழ்",
  "te-IN": "తెలుగు",
  "kn-IN": "ಕನ್ನಡ",
  "ml-IN": "മലയാളം",
};
export type Locale = keyof typeof languages;
export const health = z.object({ status: z.literal("ok") });
export const environment = z.object({
  WEB_PORT: z.coerce.number().int().min(1).max(65535).default(5173),
});
export const date = (locale: string, time = new Date()) =>
  new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeZone: "Asia/Kolkata",
  }).format(time);
// Whole rupees show without ".00" (₹120, not ₹120.00); paise stay (₹12.50).
export const inr = (locale: string, n: number) => {
  const digits = Number.isInteger(n) ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
};
// An amount as typed in a field: 4090, or 12.50 when there are paise.
export const plainAmount = (paise: number) =>
  paise % 100 ? (paise / 100).toFixed(2) : String(paise / 100);
export const salaryLabel = (locale: string, paise: number) =>
  inr(locale, paise / 100);
