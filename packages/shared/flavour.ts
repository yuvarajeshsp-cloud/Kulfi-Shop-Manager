// Suggested kulfi colours from the flavour name. These are product data, not
// brand colours: the owner can change any of them on the product page.
const flavours: [RegExp, string][] = [
  [/black\s*curr?[ae]nt/i, "#5b2a5e"],
  [/blue\s*berr/i, "#5468b8"],
  [/green\s*apple/i, "#9ccf5a"],
  [/custard\s*apple|sitaphal|seetha/i, "#e4ead0"],
  [/dry\s*fruit/i, "#c98d4e"],
  [/water\s*melon/i, "#f05a68"],
  [/straw\s*berr/i, "#f2788c"],
  [/gul\s*kand/i, "#b2456b"],
  [/gulab|rose/i, "#f3a5bd"],
  [/chocolate|choco/i, "#6b3f2a"],
  [/mango/i, "#ffb03b"],
  [/guava/i, "#f48b7f"],
  [/kesar|saffron/i, "#f3b33d"],
  [/pista|pistachio/i, "#a7c96f"],
  [/badam|almond/i, "#e6c28e"],
  [/kaj(oo|u)r|date/i, "#8a5a2e"],
  [/coconut/i, "#f3efe4"],
  [/chikoo|sapota/i, "#a8774a"],
  [/paan|betel/i, "#5f9e4a"],
  [/butter\s*scotch/i, "#e7a64a"],
  [/malai|cream|milk/i, "#f5ecd2"],
];
export const plainKulfi = "#f3e6c4";
export function flavourColour(name: string) {
  return flavours.find(([re]) => re.test(name))?.[1] ?? plainKulfi;
}
// Toppings drawn on the kulfi picture, from the flavour name.
export type Topping = "pista" | "almond" | "date" | "saffron";
export function flavourToppings(name: string): Topping[] {
  const t: Topping[] = [];
  if (/pista|pistachio/i.test(name)) t.push("pista");
  if (/badam|almond|dry\s*fruit/i.test(name)) t.push("almond");
  if (/kaj(oo|u)r|date|dry\s*fruit/i.test(name)) t.push("date");
  if (/kesar|saffron/i.test(name)) t.push("saffron");
  return t;
}
