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
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3100),
  WEB_PORT: z.coerce.number().int().min(1).max(65535).default(5173),
});
export const date = (locale: string, time = new Date()) =>
  new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeZone: "Asia/Kolkata",
  }).format(time);
export const inr = (locale: string, n: number) =>
  new Intl.NumberFormat(locale, { style: "currency", currency: "INR" }).format(
    n,
  );
export const salaryLabel = (locale: string, paise: number) =>
  inr(locale, paise / 100);
