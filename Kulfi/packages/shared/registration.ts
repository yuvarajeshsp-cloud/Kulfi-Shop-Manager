import { z } from "zod";
import { languages } from "./index";
export const name = z.string().trim().min(1).max(80);
export const mobile = z
  .string()
  .transform((input) => {
    const digits = input
      .normalize("NFKC")
      .replace(/[\s().\u200b\u200e\u200f\u2010-\u2015-]/g, "");
    return digits.replace(/^(?:0|(?:00|\+)?91)(?=\d{10}$)/, "");
  })
  .pipe(z.string().regex(/^[6-9]\d{9}$/));
export const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ pattern: z.regexes.html5Email }))
  .refine((v) => v.split("@")[1]?.includes("."));
export const locale = z.enum(Object.keys(languages) as [string, ...string[]]);
export const setup = z.object({
  business: name,
  name,
  mobile,
  email,
  password: z
    .string()
    .max(128)
    .refine((v) => v.trim().length >= 12),
  locale,
});
export const messages = {
  business: "businessError",
  name: "nameError",
  mobile: "mobileError",
  email: "emailError",
  password: "lengthError",
  repeat: "matchError",
  locale: "language",
};
export function firstIssue(
  issues: readonly { path: readonly PropertyKey[] }[],
) {
  const key = String(issues[0]?.path[0]);
  return Object.hasOwn(messages, key)
    ? messages[key as keyof typeof messages]
    : "invalid";
}
