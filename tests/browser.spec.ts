import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { languages } from "../packages/shared/index.ts";
test("fresh disposable setup through staff offline sign-in", async ({
  page,
  context,
}) => {
  test.setTimeout(180000);
  await page.goto("/");
  await expect(page.locator("#splash img")).toHaveAttribute(
    "src",
    "/melting-v2.gif",
  );
  await expect(page.locator("#splash")).toBeVisible();
  await expect(page.locator("#splash")).toHaveCount(0);
  const switchLanguage = async (locale: string) => {
    const url = page.url();
    await page.locator("header .languageLink").click();
    await page.locator("main .picker select").first().selectOption(locale);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await page.goto(url);
    await expect(page.locator("main .picker")).toHaveCount(0);
  };
  await expect(page.locator("h1")).toHaveText("Set up your franchise");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const check = async () => {
    const report = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(report.violations.map((v) => v.id)).toEqual([]);
  };
  const submit = () =>
    page.locator("form button[type=submit], form .action").last().click();
  const fill = async (fields: Record<string, string>) => {
    for (const [name, v] of Object.entries(fields))
      await page.locator('[name="' + name + '"]').fill(v);
  };
  await check();
  const shot = async (name: string) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "test-results/" + name + ".png",
      fullPage: true,
    });
  };
  await shot("setup");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".accessCard .art")).toBeHidden();
  await expect(page.locator("#business")).toBeInViewport();
  await shot("compactSetup");
  await page.setViewportSize({ width: 1280, height: 800 });
  const keyTo = async (key: string, selector: string) => {
    await page.keyboard.press(key);
    await expect(page.locator(selector)).toBeFocused();
  };
  await expect(page.locator("#business")).toBeFocused();
  await page.keyboard.type("Edit");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+c");
  await keyTo("Tab", "#name");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(page.locator("#name")).toHaveValue("Edit");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.locator("#name")).toHaveValue("");
  await keyTo("Shift+Tab", "#business");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  for (const field of [
    "#name",
    "#mobile",
    "#email",
    "#password",
    "#password + button",
    "#repeat",
    "#repeat + button",
    "form .action",
  ])
    await keyTo("Tab", field);
  await keyTo("Shift+Tab", "#repeat + button");
  await page.keyboard.press("Space");
  await expect(page.locator("#repeat")).toHaveAttribute("type", "text");
  await page.keyboard.press("Space");
  await submit();
  await expect(page.locator(".authField [role=alert]")).toHaveCount(6);
  await expect(page.locator("#business")).toBeFocused();
  const checkRoutes = async () => {
    const links = page.locator("aside nav > a");
    const count = await links.count();
    expect(count).toBeGreaterThan(0);
    for (let index = 1; index <= count; index++) {
      const link = links.nth(index % count);
      await link.press("Enter");
      await expect(link).toHaveAttribute("aria-current", "page");
      await expect(page.locator("h1")).toBeFocused();
      if ((await link.getAttribute("href")) === "#owner/dashboard")
        await expect(
          page.locator("main .dashboard .metric").first(),
        ).toBeVisible();
      await keyTo(
        "Tab",
        index === count
          ? (await link.getAttribute("href")) === "#staff/today"
            ? "main .pageActions button >> nth=0"
            : "main .dashFilters select"
          : "main a.back >> nth=0",
      );
      await keyTo("Shift+Tab", "header .accountMenu summary");
    }
  };
  const password = crypto.randomUUID();
  await fill({
    business: "Fixture",
    name: "Test",
    mobile: "91 90000-00001",
    email: "fixture@example.invalid",
    password,
    repeat: password,
  });
  await fill({ mobile: "123", email: "bad", repeat: password + "1" });
  await submit();
  await expect(page.locator(".authField [role=alert]")).toHaveCount(3);
  await expect(page.locator("#mobile")).toBeFocused();
  await expect(page.locator("#name")).toHaveValue("Test");
  await fill({
    mobile: "91 90000-00001",
    email: "fixture@example.invalid",
    repeat: password,
  });
  await page.locator("#repeat").press("Enter");
  await expect(page.locator("h1")).toHaveText("Dashboard");
  await page.setViewportSize({ width: 390, height: 844 });
  const headerBox = await page.locator(".workspace > header").boundingBox();
  expect(headerBox!.height).toBeLessThanOrEqual(60);
  await expect(page.locator("main .metric").first()).toBeInViewport();
  await page.locator(".accountMenu summary").click();
  await expect(page.locator(".accountPopover .signout")).toBeVisible();
  await page.locator(".accountMenu summary").click();
  await shot("compactDashboard");
  let releaseCatalog!: () => void;
  const waiting = new Promise<void>((resolve) => {
    releaseCatalog = resolve;
  });
  await page.route(
    "**/api/catalog",
    async (route) => {
      await waiting;
      await route.continue();
    },
    { times: 1 },
  );
  await page.goto("/#owner/products");
  const loadingImage = page.locator("main .catalog .kulfiLoader img");
  try {
    await expect(loadingImage).toBeVisible();
    for (const width of [360, 1373]) {
      await page.setViewportSize({ width, height: 781 });
      await expect(loadingImage).toHaveCSS("object-fit", "contain");
      await expect(loadingImage).toHaveCSS("width", "124px");
      await expect(loadingImage).toHaveCSS("height", "124px");
      await expect(loadingImage).toBeInViewport({ ratio: 1 });
      await shot("loader" + width);
    }
  } finally {
    releaseCatalog();
  }
  await expect(page.locator(".catalog .empty")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#owner/dashboard");
  await expect(page.locator(".dashFilters")).toBeVisible();
  await page.reload();
  await expect(page.locator("#splash")).toBeVisible();
  await expect(page.locator("#splash img")).toHaveJSProperty(
    "naturalWidth",
    360,
  );
  await page.screenshot({ path: "test-results/splash.png" });
  await expect(page.locator("#splash")).toHaveCount(0);
  await page.goto("/#owner/reports");
  await expect(page.locator(".reportsPage .recordLink")).toHaveCount(12);
  await page.locator(".reportsPage .recordLink").first().click();
  await expect(page.locator(".reportsPage .reportMetrics")).toBeVisible();
  await page.goto("/#owner/inventory/restock/settings");
  await expect(page).toHaveURL(/#owner\/settings\/coverage$/);
  await expect(page.locator(".restockPage form")).toBeVisible();
  await page.goto("/#owner/settings");
  // Settings is a grouped index: 15 links in 5 groups, plus the business card.
  await expect(page.locator(".hub .recordLink")).toHaveCount(15);
  await expect(page.locator(".hub .settingsGroup")).toHaveCount(5);
  await expect(page.locator(".hub .businessCard")).toContainText("Fixture");
  await shot("settingsHub");
  await page.goto("/#owner/settings/profile");
  await expect(page.locator("main input").first()).toHaveValue("Fixture");
  await page.getByLabel("Address").fill("Market Road");
  await page.locator("main button.action").click();
  await expect(page.locator("main [role=status]")).toBeVisible();
  await page.goto("/#owner/settings/reasons");
  await page.locator("input[name=label]").fill("Trial loss");
  await page.locator("main button.action").click();
  await expect(page.locator(".prefRow")).toContainText("Trial loss");
  await page.goto("/#owner/settings/backup");
  await page.locator("[name=current]").fill(password);
  for (const field of ["pass", "repeat"])
    await page.locator("[name=" + field + "]").fill("temporary archive only");
  const download = page.waitForEvent("download", { timeout: 10000 });
  await page.locator("main .action").click();
  const file = await download;
  await page.getByText("Verify backup file").click();
  await page.locator("input[type=file]").setInputFiles((await file.path())!);
  await page.locator("[name=pass]").fill("temporary archive only");
  await page.locator("main .action").click();
  await expect(page.locator("main [role=status]")).toContainText(
    "Backup verified",
  );
  await page.goto("/#owner/settings");
  await page.getByRole("searchbox").fill("appear");
  await expect(page.locator(".hub .recordLink")).toHaveCount(1);
  await page.locator(".hub .recordLink").click();
  await expect(page).toHaveURL(/#owner\/settings\/appearance$/);
  await expect(page.locator(".prefs")).toBeVisible();
  await page.getByLabel("Dark mode").check();
  await page.locator(".prefs .action").click();
  await expect(page.locator(".night")).toBeVisible();
  await page.getByLabel("Dark mode").uncheck();
  await page.locator(".prefs .action").click();
  await page.goto("/#owner/settings/dashboard");
  const chartRows = page.locator(".prefs .prefRow");
  await expect(chartRows).toHaveCount(12);
  for (const width of [1373, 768, 360]) {
    await page.setViewportSize({ width, height: 781 });
    const aligned = await chartRows.evaluateAll((rows) =>
      rows.every((row) => {
        const [label, up, down] = Array.from(row.children, (child) =>
          child.getBoundingClientRect(),
        );
        const bounds = row.getBoundingClientRect();
        return (
          label.width > 0 &&
          label.right <= up.left &&
          up.right <= down.left &&
          Math.abs(down.right - bounds.right) < 1 &&
          bounds.right <= window.innerWidth &&
          [up, down].every(
            (b) =>
              b.width === 44 &&
              b.height === 44 &&
              Math.abs(b.y + b.height / 2 - label.y - label.height / 2) < 1,
          )
        );
      }),
    );
    expect(aligned).toBe(true);
    if (width !== 768) await shot("chartSettings" + width);
  }
  await expect(chartRows.first().locator("button").first()).toBeDisabled();
  await chartRows.first().locator("button").last().click();
  await expect(chartRows.nth(1)).toContainText("Sales trend");
  await chartRows.nth(1).locator("button").first().click();
  await expect(chartRows.first()).toContainText("Sales trend");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".prefs select").selectOption("month");
  await page.getByLabel("Sales trend", { exact: true }).uncheck();
  await page.locator(".prefs .action").click();
  await page.goto("/#owner/dashboard");
  await expect(page.locator(".dashFilters select")).toHaveValue("month");
  await expect(page.locator(".metric").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sales trend" })).toHaveCount(
    0,
  );
  await page.goto("/#owner/settings/dashboard");
  await page.locator(".prefs select").selectOption("last3Months");
  await page.getByLabel("Sales trend", { exact: true }).check();
  await page.locator(".prefs .action").click();
  await page.goto("/#owner/dashboard");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator(".title .dashRefresh")).toBeVisible();
  for (const width of [1373, 1280, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 781 });
    const h = (await page.locator("h1").boundingBox())!,
      m = (await page.locator("main").boundingBox())!;
    expect(Math.abs(h.x + h.width / 2 - m.x - m.width / 2)).toBeLessThan(1);
    for (const field of [".dashFilters select", ".dashRefresh"]) {
      const control = (await page.locator(field).boundingBox())!;
      expect(control.x + control.width).toBeLessThanOrEqual(width);
      if (width >= 360)
        expect(
          Math.abs(control.y + control.height / 2 - h.y - h.height / 2),
        ).toBeLessThan(1);
    }
    if ([1373, 768, 360].includes(width)) await shot("toolbar" + width);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await checkRoutes();
  await page.locator('aside a[href="#owner/products"]').click();
  await expect(page.locator(".title .finder")).toBeVisible();
  await expect(page.locator(".title .addRecord")).toHaveCount(1);
  await page.goto("/#owner/products");
  const cat = page.locator(".catalog");
  const controls = page.locator(".catalog, .pageActions");
  const press = async (name: string) =>
    controls
      .getByRole("button", { name, exact: true })
      .or(controls.getByRole("link", { name, exact: true }))
      .first()
      .click();
  await press("Add category");
  await fill({ name: "QA category" });
  await press("Save");
  await press("Categories");
  await expect(cat.locator(".record")).toContainText("QA category");
  await cat.locator(".recordLink").first().click();
  await expect(cat.locator(".facts")).toContainText("QA category");
  await page.locator("main a.back").click();
  await expect(cat.locator(".recordLink")).toHaveCount(1);
  await page.locator("main a.back").click();
  await press("Add product");
  await expect(cat.locator("[name=name]")).toBeFocused();
  await keyTo("Tab", "[name=category]");
  await fill({
    name: "QA product",
    sku: "QA-01",
    cost: "12.35",
    selling: "25",
    minimum: "10",
    target: "8",
  });
  await press("Save");
  await expect(cat.locator("[role=alert]")).toContainText("Target stock");
  await fill({ target: "50" });
  await cat.locator("summary").click();
  await fill({ "ta-IN": "சோதனை" });
  await cat.locator("[name=batch]").check();
  await cat.locator("[name=expiry]").check();
  await cat.locator("[type=file]").setInputFiles("apps/web/public/icon192.png");
  await expect(cat.locator(".photo img")).toBeVisible();
  await press("Save");
  await expect(cat.locator(".record")).toContainText("₹25");
  await check();
  await shot("catalog");
  await page.setViewportSize({ width: 360, height: 800 });
  await switchLanguage("ta-IN");
  await expect(cat.locator(".record")).toContainText("சோதனை");
  await cat.locator(".recordLink").press("Enter");
  await expect(cat.locator(".facts")).toContainText("QA-01");
  await page.locator(".title .action").click();
  await expect(cat.locator("[name=batch]")).toBeChecked();
  await expect(cat.locator(".photo img")).toBeVisible();
  for (const lang of Object.keys(languages)) {
    await switchLanguage(lang);
    await page.locator(".title .action").click();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  }
  await switchLanguage("en-IN");
  await page.locator(".title .action").click();
  await check();
  await shot("editProduct");
  await fill({ selling: "27.50" });
  await cat.locator("[name=status]").selectOption("archived");
  await press("Save");
  await expect(page.locator("dialog.confirmPrices")).toContainText("₹27.50");
  await page.getByRole("button", { name: "No, go back" }).click();
  await expect(cat.locator("[name=selling]")).toHaveValue("27.50");
  await press("Save");
  await page.getByRole("button", { name: "Yes, change prices" }).click();
  await expect(cat.locator(".facts")).toContainText("₹27.50");
  await press("Edit");
  await cat.getByText("Price history").click();
  await expect(cat.locator("tbody tr")).toHaveCount(2);
  await cat.locator("[name=status]").selectOption("active");
  await press("Save");
  await expect(page.locator("dialog.confirmPrices")).toHaveCount(0);
  await expect(cat.locator(".facts")).toContainText("₹27.50");
  await page.goto(page.url().split("#")[0] + "#owner/products");
  await expect(cat.locator(".record")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('aside nav a[href="#owner/inventory"]').click();
  await expect(cat.locator(".wsRow")).toContainText("Out of stock");
  await page.goto(page.url().split("#")[0] + "#owner/suppliers");
  await press("Add supplier");
  await fill({ name: "QA supplier" });
  await shot("supplierAdd");
  await expect(cat.locator("[name=default]")).toBeChecked();
  await press("Save");
  await expect(cat.locator("h2").first()).toContainText("QA supplier");
  await page.goto(page.url().split("#")[0] + "#owner/purchases/new");
  await expect(cat.locator("[name=supplier] option:checked")).toHaveText(
    "QA supplier",
  );
  await fill({ invoice: "INV-01", reference: "Van 1" });
  const day = await cat.locator("[name=day]").inputValue();
  const [y, m, d] = day.split("-").map(Number);
  const expected = new Date(Date.UTC(y, m + 5, Math.min(d, 28)));
  await expect(cat.locator("[name=expiry]")).toHaveValue(
    new RegExp("^" + expected.toISOString().slice(0, 8)),
  );
  await cat.locator("[name=product]").click();
  await cat.getByRole("listbox").getByRole("option").first().click();
  await expect(cat.locator("[name=price]")).toHaveAttribute("readonly", "");
  await cat.getByRole("button", { name: "Change cost" }).click();
  await fill({ units: "10", price: "12.34", expiry: day });
  await press("Add to list");
  await expect(cat.locator(".itemList .posting")).toHaveCount(1);
  await expect(cat.locator("[name=units]")).toHaveValue("");
  await cat.locator("[name=product]").click();
  await expect(cat.getByRole("listbox").getByRole("option")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await cat.getByRole("button", { name: /^Edit item/ }).click();
  await expect(cat.locator(".itemList .posting")).toHaveCount(0);
  await expect(cat.locator("[name=units]")).toHaveValue("10");
  await fill({ units: "0", price: "14.59" });
  await press("Add to list");
  await expect(cat.locator("[role=alert]")).toBeVisible();
  await press("Review purchase");
  await expect(cat.locator("[role=alert]")).toContainText("not in the list");
  await fill({ units: "40" });
  await press("Add to list");
  await expect(cat.locator(".bill")).toContainText("₹583.60");
  await check();
  await shot("purchase");
  await press("Review purchase");
  await expect(cat.locator("[name=supplier]")).toBeDisabled();
  await press("Edit");
  await expect(cat.locator("[name=invoice]")).toHaveValue("INV-01");
  await press("Review purchase");
  await expect(cat.locator(".reviewSummary")).toContainText("INV-01");
  await shot("purchaseReview");
  await context.setOffline(true);
  for (const confirmButton of await cat
    .getByRole("button", { name: "Confirm purchase" })
    .all())
    await expect(confirmButton).toBeDisabled();
  await context.setOffline(false);
  await expect(cat.locator(".reviewSummary")).toContainText("INV-01");
  await expect(cat.locator(".posting")).toHaveCount(1);
  await press("Confirm purchase");
  await expect(page.locator("dialog.confirmPrices")).toContainText("₹14.59");
  await page.getByRole("button", { name: "Yes, update products" }).click();
  await expect(cat.locator(".recordLink")).toContainText("Invoice-001");
  await page.goto(page.url().split("#")[0] + "#owner/products");
  await expect(page.locator("main table")).toContainText("₹14.59");
  await page.goto(page.url().split("#")[0] + "#owner/purchases");
  await page.locator('aside nav a[href="#owner/purchases"]').click();
  await expect(cat.locator("[name=supplier]")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Add new purchase" }),
  ).toBeVisible();
  await shot("purchaseList");
  // The date filter narrows the list and its total, and survives opening a
  // record and coming back.
  const bar = cat.locator(".periodBar");
  await expect(bar).toContainText("₹583.60");
  await bar.getByLabel("Period").selectOption("lastMonth");
  await expect(cat).toContainText("Nothing in these dates.");
  await expect(bar).toContainText("₹0");
  await bar.getByLabel("Period").selectOption("month");
  await expect(bar).toContainText("₹583.60");
  await cat.locator(".recordLink").press("Enter");
  await expect(cat.locator(".invoice .posting")).toHaveCount(1);
  await expect(cat.locator(".invoice .bill")).toContainText("₹583.60");
  await expect(cat.locator(".invoice")).toContainText("QA supplier");
  await check();
  await shot("purchaseDetail");
  await expect(cat.locator(".invoice h2").first()).toContainText("Invoice-001");
  await press("Change supplier and invoice");
  await cat.locator(".supplierInvoice [name=invoice]").fill("INV-01B");
  await press("Save");
  await expect(cat.locator(".invoice")).toContainText("INV-01B");
  await press("Change supplier and invoice");
  await cat.locator(".supplierInvoice [name=invoice]").fill("INV-01");
  await press("Save");
  await expect(cat.locator(".invoice")).toContainText("INV-01");
  await page.reload();
  await expect(cat.locator(".invoice")).toContainText("INV-01");
  await page.locator("main a.back").click();
  await press("Add new purchase");
  await expect(cat.locator("[name=supplier]")).toBeVisible();
  await page.goBack();
  await expect(cat.locator(".recordLink")).toContainText("Invoice-001");
  await page.locator('aside nav a[href="#owner/inventory"]').click();
  await expect(cat.locator(".wsRow")).toContainText("₹14.59");
  await expect(cat.locator(".stats")).toContainText("₹583.60");
  await expect(cat.locator(".wsRow")).toContainText("Expires within 7 days");
  await cat.locator(".recordLink").first().click();
  await expect(cat.locator(".wsRow")).toHaveCount(1);
  await check();
  await shot("inventory");
  await page.setViewportSize({ width: 360, height: 800 });
  for (const route of ["inventory", "purchases"]) {
    await page.goto("/#owner/" + route);
    await expect(
      page.locator(route === "inventory" ? ".stats" : ".addRecord"),
    ).toBeVisible();
    for (const lang of Object.keys(languages)) {
      await switchLanguage(lang);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(360);
      if (lang === "ta-IN") await shot(route + "Tamil");
    }
  }
  await switchLanguage("en-IN");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('aside nav a[href="#owner/dashboard"]').click();
  await page.locator('aside nav a[href="#owner/staff"]').click();
  await expect(page.locator(".manage")).toBeVisible();
  // The Staff tab offers Add staff directly (also under Settings).
  await expect(page.locator(".title .action")).toHaveCount(1);
  await page.goto("/#owner/settings/staff");
  await expect(page.locator("h1")).toBeFocused();
  await keyTo("Tab", "main a.back");
  await keyTo("Tab", ".title .action");
  await keyTo("Enter", "#name");
  await keyTo("Tab", "#mobile");
  await keyTo("Shift+Tab", "#name");
  await keyTo("Shift+Tab", ".manage .back");
  await keyTo("Enter", ".title .action");
  await keyTo("Enter", "#name");
  await fill({
    name: "Test staff",
    mobile: "9000000002",
    pin: "053294",
    amount: "250",
  });
  await page.locator("[name=hours]").selectOption("8");
  await submit();
  await expect(page.locator(".person")).toContainText("₹250");
  await shot("team");
  await page.locator(".person .recordLink").click();
  await expect(page.locator(".facts")).toContainText("9000000002");
  await expect(page.locator(".choices button")).toHaveCount(4);
  await page.locator("main a.back").click();
  await expect(page.locator(".person .recordLink")).toBeVisible();
  await page.locator('aside nav a[href="#owner/daily"]').click();
  await press("Allocate stock");
  await page.locator("[name=staff]").selectOption({ label: "Test staff" });
  await cat.locator("[name^=qty-]").fill("41");
  await press("Review allocation");
  await expect(cat.getByRole("alert")).toContainText("exceeds");
  await cat.locator("[name^=qty-]").fill("32");
  await page.setViewportSize({ width: 360, height: 800 });
  for (const lang of Object.keys(languages)) {
    await switchLanguage(lang);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
    if (lang === "ta-IN") await shot("allocateTamil");
  }
  await switchLanguage("en-IN");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator("[name=staff]").selectOption({ label: "Test staff" });
  await cat.locator("[name^=qty-]").fill("32");
  await press("Review allocation");
  await expect(cat.locator(".allocDesk table")).toContainText("32");
  await expect(cat.locator(".allocDesk table")).toContainText("₹27.50");
  await check();
  await shot("allocationReview");
  await press("Confirm allocation");
  await expect(cat.locator(".allocated")).toBeVisible();
  await page.locator("main a.back").click();
  await expect(cat.locator(".recordLink")).toHaveCount(1);
  await cat.locator(".recordLink").press("Enter");
  // The day is one table: type returns in place, totals update beside it.
  await expect(cat.locator(".deskTotals")).toContainText("32");
  await cat.getByLabel("Returned quantity · QA product").fill("5");
  await expect(cat.locator(".deskTotals")).toContainText("₹742.50");
  // Usable and Lost are hidden until the shop setting is turned on.
  await expect(cat.locator(".deskTable thead th")).toHaveCount(5);
  await expect(cat.getByLabel(/^Verified usable return/)).toHaveCount(0);
  await check();
  await shot("ownerEntry");
  await page.locator('aside nav a[href="#owner/inventory"]').click();
  await expect(cat.locator(".stats strong")).toHaveText([
    "8",
    "32",
    "40",
    "₹583.60",
  ]);
  await page.setViewportSize({ width: 1373, height: 781 });
  const title = page.locator("main .title h1");
  const back = page.locator("main .title .back");
  const profile = page.locator("header .accountMenu summary");
  for (const width of [360, 768, 1373]) {
    await page.setViewportSize({ width, height: 781 });
    const h = (await title.boundingBox())!,
      b = (await back.boundingBox())!,
      m = (await page.locator("main").boundingBox())!;
    expect(Math.abs(h.x + h.width / 2 - m.x - m.width / 2)).toBeLessThan(1);
    expect(Math.abs(h.y + h.height / 2 - b.y - b.height / 2)).toBeLessThan(1);
    expect(h.x - b.x - b.width).toBeLessThan(10);
    expect((await profile.boundingBox())!.x).toBeGreaterThan(
      (await page.locator("header .languageLink").boundingBox())!.x,
    );
    await expect(page.locator(".signout")).toBeHidden();
    if (width === 360) await shot("mobileHeader");
  }
  await shot("allocatedInventory");
  await profile.press("Enter");
  await expect(page.locator(".accountPopover")).toContainText("Test · Owner");
  await shot("profileMenu");
  await page.keyboard.press("Escape");
  await expect(profile).toBeFocused();
  await expect(page.locator(".signout")).toBeHidden();
  await profile.click();
  await title.click();
  await expect(page.locator(".signout")).toBeHidden();
  await profile.click();
  const ownerState = await context.storageState({ indexedDB: true });
  await page.locator(".signout").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".switch")).toBeVisible();
  await shot("login");
  const admin = await context
    .browser()!
    .newContext({ storageState: ownerState, baseURL: "http://127.0.0.1:4173" });
  const panel = await admin.newPage();
  await panel.goto("/");
  await panel.locator("[name=login]").fill("fixture@example.invalid");
  await panel.locator("[name=secret]").fill(password);
  await panel.locator("form .action").click();
  await expect(panel.locator("h1")).toHaveText("Dashboard");
  await panel.locator('aside a[href="#owner/settings"]').click();
  await expect(panel.locator(".manage")).toBeVisible();
  await page.locator(".switch button").last().click();
  await expect(page.locator("#login")).toBeFocused();
  await keyTo("Tab", "#secret");
  await fill({ login: "9000000002", secret: "053294" });
  await submit();
  await expect(page.locator("h1")).toHaveText("Today’s stock");
  await expect(cat.locator(".issuedRow")).toContainText("₹27.50");
  await expect(cat.locator(".issuedRow")).not.toContainText("₹14.59");
  await check();
  await page.setViewportSize({ width: 1280, height: 800 });
  await checkRoutes();
  await page.setViewportSize({ width: 390, height: 844 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Offline unlock");
  await fill({ secret: "053294" });
  await submit();
  await expect(page.locator("h1")).toHaveText("Today’s stock");
  await expect(cat.locator(".issueTotal")).toContainText("32");
  await press("I received this stock");
  await expect(cat).toContainText("Waiting to sync");
  await shot("offlineReceipt");
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Offline unlock");
  await fill({ secret: "053294" });
  await submit();
  await expect(cat).toContainText("Waiting to sync");
  await page.goto("/#staff/returns");
  await page.locator(".title a.action").click();
  const count = cat.locator("[name^=ret-]");
  await press("Save returns");
  await expect(count).toBeFocused();
  await count.fill("33");
  await expect(cat.locator("[role=alert]")).toBeVisible();
  await count.fill("7");
  await expect(cat.locator(".issueTotal")).toContainText("₹687.50");
  await check();
  await shot("returnEntry");
  if (process.env.RECONNECT_DURING_ENTRY) {
    const confirmed = page.waitForResponse(
      (r) => r.url().endsWith("/api/syncOperation") && r.ok(),
    );
    await context.setOffline(false);
    await confirmed;
    await expect(
      cat.getByRole("button", { name: "Save returns" }),
    ).toBeEnabled();
    await expect(count).toHaveValue("7");
    await context.setOffline(true);
  }
  await press("Save returns");
  await expect(cat.locator(".returnSummary")).toContainText("Sold 25");
  await expect(cat).toContainText("Waiting to sync");
  await page.setViewportSize({ width: 390, height: 1190 });
  await shot("offlineReturns");
  await page.reload();
  await fill({ secret: "053294" });
  await submit();
  await page.goto("/#staff/returns");
  await cat.locator(".recordLink").first().click();
  await expect(cat.locator(".returnSummary")).toContainText("₹687.50");
  for (const locale of Object.keys(languages)) {
    await switchLanguage(locale);
    await expect(cat.locator(".returnSummary")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    if (locale === "ta-IN") {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.setViewportSize({ width: 390, height: 1360 });
      await shot("returnsTamil");
    }
    for (const [width, height] of [
      [360, 800],
      [390, 844],
      [412, 915],
      [768, 1024],
      [820, 1180],
      [1366, 768],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
  await switchLanguage("en-IN");
  await page.goto("/#staff/today");
  await expect(page.locator("h1")).toHaveText("Today’s stock");
  const syncedLanguage = page.waitForResponse(
    (r) => r.url().endsWith("/api/language") && r.ok(),
  );
  await context.setOffline(false);
  await syncedLanguage;
  await expect(cat.locator(".confirmed")).toBeVisible();
  await expect(page.locator("dd").nth(1)).toHaveText("0");
  await panel.locator('aside nav a[href="#owner/daily"]').click();
  await expect(panel.locator(".dailyPage .recordState").first()).toHaveText(
    "Stock received",
  );
  await panel.locator(".dailyPage .recordLink").first().click();
  await expect(panel.locator(".deskTotals")).toContainText("₹687.50");
  await panel.screenshot({
    path: "test-results/ownerReturns.png",
    fullPage: true,
  });
  await expect(panel.locator(".dailyPage")).toContainText(
    "Returns last updated by · Test staff",
  );
  const returned = panel.getByLabel("Returned quantity · QA product");
  await expect(returned).toHaveValue("7");
  await returned.fill("8");
  await panel.getByRole("button", { name: "Save", exact: true }).click();
  await expect(panel.locator(".deskTotals")).toContainText("₹660");
  await expect(
    panel.getByText("Returns last updated by · Test", { exact: true }),
  ).toBeVisible();
  await panel.screenshot({
    path: "test-results/ownerRevision.png",
    fullPage: true,
  });
  await page.goto("/#staff/returns");
  const refreshed = page.waitForResponse(
    (r) => r.url().endsWith("/api/assigned") && r.ok(),
  );
  await page.getByRole("button", { name: "Refresh stock" }).click();
  await refreshed;
  await context.setOffline(true);
  await page.goto("/#staff/collection");
  await cat.locator(".recordLink").first().click();
  await cat.getByLabel("Reported cash").fill("500.00");
  await cat.getByLabel("Reported UPI").fill("160.00");
  await cat.getByRole("button", { name: "Next" }).click();
  await cat.getByRole("button", { name: "Submit day" }).click();
  await expect(cat).toContainText("Waiting to sync");
  await shot("staffCollection");
  await page.reload();
  await fill({ secret: "053294" });
  await submit();
  await expect(cat).toContainText("Waiting to sync");
  // The owner revised returns while this device was offline. Preserve the
  // conflicting submission until the staff member explicitly discards it.
  const conflict = page.waitForResponse((r) =>
    r.url().endsWith("/api/syncOperation"),
  );
  await context.setOffline(false);
  const replay = await conflict;
  if (replay.status() === 409) {
    await page.goto("/#staff/sync");
    await expect(page.locator("main")).toContainText("Conflict");
    await expect(page.locator("main")).toContainText("₹500");
    await page.locator("main").getByRole("button", { name: "Discard" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Discard" })
      .click();
    await page.goto("/#staff/collection");
    await cat.locator(".recordLink").first().click();
    await cat.getByLabel("Reported cash").fill("500.00");
    await cat.getByLabel("Reported UPI").fill("160.00");
    await cat.getByRole("button", { name: "Next" }).click();
    const submission = page.waitForResponse(
      (r) => r.url().endsWith("/api/syncOperation") && r.ok(),
    );
    await cat.getByRole("button", { name: "Submit day" }).click();
    await submission;
  } else expect(replay.ok()).toBeTruthy();
  const setting = await admin.newPage();
  await setting.goto("/#owner/settings/losses");
  await setting.getByLabel("Show Usable and Lost on sales days").click();
  await expect(setting.locator("main")).toContainText("Changes saved");
  await setting.reload();
  await expect(
    setting.getByLabel("Show Usable and Lost on sales days"),
  ).toBeChecked();
  await setting.close();
  await panel.reload();
  const review = panel.locator(".dayDesk");
  await expect(review.locator(".deskTable thead th")).toHaveCount(7);
  await expect(review.getByLabel("Reported cash")).toHaveValue("500");
  await review
    .getByRole("button", { name: "Add non-sale stock · QA product" })
    .click();
  await review.getByLabel("Non-sale reason").selectOption("damaged");
  await review.getByLabel("Quantity", { exact: true }).fill("2");
  await review.getByLabel("Verified usable return · QA product").fill("6");
  // An amount not entered yet is empty with a plain 0 as the hint.
  const handover = review.getByLabel("Cash handed over");
  await expect(handover).toHaveValue("");
  await expect(handover).toHaveAttribute("placeholder", "0");
  await handover.fill("490");
  await expect(handover).toHaveCSS("background-image", /svg/);
  await review
    .locator(".deskCash")
    .screenshot({ path: "test-results/amountFields.png" });
  await review.getByLabel("Verified UPI").fill("160.00");
  await review.getByLabel("Approved expenses from cash").fill("10.00");
  await review.getByLabel("Expense category").fill("Petrol");
  await expect(review.locator(".deskTotals")).toContainText("₹660");
  await panel.screenshot({
    path: "test-results/ownerReview.png",
    fullPage: true,
  });
  await panel.setViewportSize({ width: 390, height: 844 });
  expect(
    await panel.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await panel.screenshot({ path: "test-results/ownerReviewMobile.png" });
  await panel.setViewportSize({ width: 1280, height: 800 });
  await review.getByRole("button", { name: "Save", exact: true }).click();
  await expect(panel.locator(".daySteps li.done")).toContainText([
    "Stock out",
    "Returns",
    "Cash check",
  ]);
  await panel.reload();
  await expect(
    panel.getByLabel("Verified usable return · QA product"),
  ).toHaveValue("6");
  // The question is the app's own: browser pop-ups are blocked in some phone
  // browsers. Saying no leaves the day open.
  const question = panel.getByRole("dialog");
  await panel.setViewportSize({ width: 390, height: 844 });
  // The open tab's icon is raised into the circle; the others share one line.
  await expect
    .poll(() =>
      panel.locator("nav.mobile a > :is(svg, picture)").evaluateAll((all) => {
        const ends = all.map((x) => x.getBoundingClientRect().bottom);
        const base = Math.max(...ends);
        return ends.map((x) => Math.round(base - x));
      }),
    )
    .toEqual([0, 13, 0, 0, 0]);
  await panel.getByRole("button", { name: "Close day", exact: true }).click();
  await expect(question).toContainText("Close this day");
  await panel.screenshot({ path: "test-results/closeQuestion.png" });
  await question.getByRole("button", { name: "Go back" }).click();
  await expect(question).toHaveCount(0);
  await expect(panel.locator(".dailyPage")).toContainText(
    "Pending verification",
  );
  await panel.setViewportSize({ width: 1280, height: 800 });
  await panel.getByRole("button", { name: "Close day", exact: true }).click();
  await question.getByRole("button", { name: "Close day" }).click();
  await expect(panel.locator(".dailyPage")).toContainText("Closed");
  await expect(panel.locator(".deskTotals")).toContainText("₹660");
  const analytics = await admin.newPage();
  await analytics.goto("/#owner/dashboard");
  await expect(
    analytics.getByRole("heading", { name: "Sales trend" }),
  ).toBeVisible();
  await expect(analytics.locator(".trendSvg").first()).toBeVisible();
  await expect(
    analytics.getByRole("heading", { name: "Sales by product" }),
  ).toBeVisible();
  await expect(analytics.locator(".vizTiles .tile")).toContainText("₹660");
  await expect(analytics.locator(".vizRing").first()).toContainText("₹");
  await expect(analytics.locator(".vizPictures")).toContainText("24");
  await expect(analytics.locator(".vizCalendar a.day")).toHaveCount(1);
  await analytics.getByText("View daily values").first().click();
  await expect(analytics.locator(".chartTable").first()).toBeVisible();
  // Pointing at a column and moving by keyboard give the same readout.
  await analytics.getByLabel("Period").selectOption("month");
  const plot = analytics.locator(".trendPlot").first();
  await plot.locator(".mark").hover();
  await expect(plot.locator(".vizTip")).toContainText("₹660");
  await analytics.mouse.move(0, 0);
  await expect(plot.locator(".vizTip")).toHaveCount(0);
  await analytics.getByLabel("Select chart day").first().fill("0");
  await expect(plot.locator(".vizTip")).toContainText("₹0");
  await analytics.getByText("More analytics").click();
  await expect(
    analytics.getByRole("heading", { name: "Non-sale stock trend" }),
  ).toBeVisible();
  expect(
    await analytics
      .getByLabel("Period")
      .locator("option")
      .evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value)),
  ).toEqual([
    "today",
    "yesterday",
    "week",
    "lastWeek",
    "month",
    "lastMonth",
    "last3Months",
    "last6Months",
    "year",
    "custom",
  ]);
  await analytics.getByLabel("Period").selectOption("custom");
  await analytics.getByLabel("From", { exact: true }).fill("2020-01-01");
  await expect(analytics.getByRole("alert")).toContainText("366 days");
  // A single day is a figure, not a one-column chart.
  await analytics.getByLabel("Period").selectOption("today");
  await expect(analytics.locator(".vizFigure").first()).toContainText("₹660");
  await analytics.getByText("More analytics").click();
  await analytics.getByLabel("Period").selectOption("last3Months");
  await expect(analytics.locator(".trendSvg").first()).toBeVisible();
  await analytics.setViewportSize({ width: 390, height: 844 });
  expect(
    await analytics.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  // A long calendar opens at the latest week with the weekdays still in sight.
  const calendar = analytics.locator(".vizCalendar.weeks");
  await calendar.scrollIntoViewIfNeeded();
  await expect(calendar.locator(".calendarHead").first()).toBeInViewport();
  await expect(calendar.locator(".calendarGrid .day").last()).toBeInViewport();
  const rowsOf = (selector: string) =>
    calendar
      .locator(selector)
      .evaluateAll((cells) => [
        ...new Set(
          cells
            .map((c) => Math.round(c.getBoundingClientRect().top))
            .sort((x, y) => x - y),
        ),
      ]);
  expect(await rowsOf(".calendarHead")).toEqual(
    await rowsOf(".calendarGrid .day"),
  );
  expect(await rowsOf(".calendarHead")).toHaveLength(7);
  await analytics.evaluate(() => window.scrollTo(0, 0));
  await analytics.screenshot({ path: "test-results/analyticsMobile.png" });
  await analytics.setViewportSize({ width: 1280, height: 800 });
  await analytics.evaluate(() => window.scrollTo(0, 0));
  await analytics.screenshot({
    path: "test-results/analyticsDesktop.png",
    fullPage: true,
  });
  // Many products and the larger-text setting: names and amounts stay whole.
  await analytics.route("**/api/dashboardAnalytics", async (route) => {
    const response = await route.fetch(),
      body = await response.json();
    const names = [
      "Malai Kulfi",
      "Kesar Pista",
      "Pista Badam Kulfi",
      "Chocolate",
      "Dry Fruit",
      "Kesar Badam",
      "Shahi gulab",
      "Strawberry",
    ];
    await route.fulfill({
      json: {
        ...body,
        totals: { ...body.totals, revenue: 2187000 },
        products: names.map((name, i) => ({
          id: "p" + i,
          name,
          regional_names: {},
          colour: null,
          shape: "stick",
          qty: 86 - i * 9,
          revenue: 430000 - i * 45000,
        })),
      },
    });
  });
  await analytics.getByLabel("Period").selectOption("month");
  await expect(analytics.locator(".vizTiles .tile").nth(5)).toBeVisible();
  for (const larger of [false, true])
    for (const width of [360, 768, 1024, 1280]) {
      await analytics.evaluate(
        (on) =>
          document
            .querySelector(".displayPrefs")!
            .classList.toggle("larger", on),
        larger,
      );
      await analytics.setViewportSize({ width, height: 800 });
      await expect
        .poll(() =>
          analytics.evaluate(() => {
            const cut = [...document.querySelectorAll(".tile")].filter(
              (e) =>
                e.scrollHeight > e.clientHeight ||
                e.scrollWidth > e.clientWidth ||
                e.getBoundingClientRect().bottom >
                  e.parentElement!.getBoundingClientRect().bottom + 1 ||
                // A word broken over two lines.
                [...e.querySelectorAll("span")].some((label) => {
                  const text = label.firstChild!,
                    range = document.createRange();
                  return [...text.textContent!.matchAll(/\S+/g)].some((m) => {
                    range.setStart(text, m.index);
                    range.setEnd(text, m.index + m[0].length);
                    return range.getClientRects().length > 1;
                  });
                }),
            );
            const thin = [
              ...document.querySelectorAll(".vizRing .vizLegend"),
            ].filter((e) => e.clientWidth && e.clientWidth < 200);
            return [
              cut
                .map(
                  (e) =>
                    `${e.getAttribute("aria-label")} ${e.clientWidth}x${e.clientHeight} needs ${e.scrollWidth}x${e.scrollHeight}`,
                )
                .join(),
              thin.length,
              Math.max(0, document.documentElement.scrollWidth - innerWidth),
            ];
          }),
        )
        .toEqual(["", 0, 0]);
      if (larger)
        await analytics.screenshot({
          path: `test-results/analyticsLarger${width}.png`,
          fullPage: true,
        });
    }
  await analytics.close();

  await panel.getByText("History and reopen").click();
  await panel.getByRole("button", { name: "Reopen day" }).click();
  await panel.getByLabel("Reason for reopening").fill("Correct damaged count");
  await panel
    .locator(".settlement form")
    .getByRole("button", { name: "Reopen day" })
    .click();
  await question.getByRole("button", { name: "Reopen day" }).click();
  await expect(panel.locator(".dailyPage")).toContainText("Reopened");
  await panel.getByText("History and reopen").click();
  await panel.getByRole("button", { name: "Audit history" }).click();
  await expect(panel.locator(".settlement")).toContainText(
    "Correct damaged count",
  );
  await panel
    .getByRole("button", { name: "Go back", exact: true })
    .last()
    .click();
  await panel.locator('aside nav a[href="#owner/inventory"]').click();
  await panel.getByRole("link", { name: "Shop wastage" }).click();
  await panel.getByRole("link", { name: "Record shop wastage" }).click();
  await expect(
    panel.getByRole("heading", { name: "Record shop wastage" }),
  ).toBeVisible();
  await panel.locator('aside nav a[href="#owner/expenses"]').click();
  await expect(panel.locator(".financeActions")).toBeVisible();
  await expect(
    panel.getByRole("link", { name: "Expense categories" }),
  ).toHaveCount(0);
  await panel.goto("/#owner/settings");
  await panel.getByRole("link", { name: "Expense categories" }).click();
  await panel.getByLabel("Category", { exact: true }).fill("Petrol");
  await panel.getByRole("button", { name: "Add category" }).click();
  await expect(panel.getByText("Petrol", { exact: true })).toBeVisible();
  await panel.getByRole("link", { name: "Go back" }).click();
  await panel.goto("/#owner/expenses");
  await panel.getByRole("link", { name: "Add expense" }).click();
  await panel.getByLabel("Category", { exact: true }).selectOption("Petrol");
  await panel.getByLabel("Amount").fill("125.50");
  await panel.getByLabel("Payment method").selectOption("upi");
  await panel.getByLabel("Notes").fill("Delivery");
  await panel.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    panel.getByRole("heading", { name: "Petrol · ₹125.50" }),
  ).toBeVisible();
  await expect(panel.locator(".financePage")).toContainText("₹125.50");
  await panel.screenshot({
    path: "test-results/expenseDetail.png",
    fullPage: true,
  });
  await panel.locator('aside nav a[href="#owner/salary"]').click();
  await panel.getByRole("link", { name: "Add salary entry" }).click();
  await panel.getByLabel("Entry type").selectOption("advance");
  await panel
    .getByLabel("Staff", { exact: true })
    .selectOption({ label: "Test staff" });
  await panel.getByLabel("Amount").fill("100");
  await panel.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    panel.getByRole("heading", { name: "Test staff · ₹100" }),
  ).toBeVisible();
  await panel.locator('aside nav a[href="#owner/salary"]').click();
  await expect(panel.locator(".financePage")).toContainText("₹100");
  await panel.screenshot({
    path: "test-results/salaryList.png",
    fullPage: true,
  });
  await panel.locator('aside nav a[href="#owner/inventory"]').click();
  await panel.getByRole("link", { name: "Smart restock" }).click();
  await expect(panel.locator(".restockPage")).toContainText(
    "Insufficient history",
  );
  await panel.locator(".restockPage a.barRow").first().click();
  await expect(panel.locator(".restockPage .facts")).toBeVisible();
  await expect(panel.locator(".restockPage form")).toHaveCount(0);
  await panel.goto("/#owner/settings/safety");
  await panel.locator(".restockPage .recordLink").first().click();
  await expect(panel.locator(".restockPage form")).toBeVisible();
  await panel.goto("/#owner/inventory/restock");
  await panel.getByRole("link", { name: "Prepare restock list" }).click();
  const qty = panel.locator(".restockLine").first().getByLabel("Quantity");
  await qty.fill("12");
  const share = panel.getByRole("link", { name: "Share via WhatsApp" });
  await expect(share).toHaveAttribute("href", /wa\.me.*12/);
  await panel.screenshot({
    path: "test-results/restockList.png",
    fullPage: true,
  });
  await panel.locator('aside nav a[href="#owner/inventory"]').click();
  await panel.locator('aside nav a[href="#owner/dashboard"]').click();
  await expect(panel.locator(".reportMetrics")).toBeVisible();
  await panel.screenshot({
    path: "test-results/dashboardReports.png",
    fullPage: true,
  });
  await panel.locator(".reportNav button").click();
  await expect(panel.locator("#reportLinks a")).toHaveCount(12);
  for (const link of await panel.locator("#reportLinks a").all()) {
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(panel.locator(".reportsPage .reportMetrics")).toBeVisible();
  }
  await panel.getByRole("link", { name: "Profit and loss" }).click();
  await expect(panel.locator(".reportTable")).toBeVisible();
  await panel.getByLabel("Period").selectOption("month");
  await expect(
    panel.getByRole("link", { name: "Share via WhatsApp" }),
  ).toHaveAttribute("href", /wa\.me/);
  await panel.evaluate(() => {
    window.print = () => {
      document.body.dataset.printed = "yes";
    };
  });
  await panel.getByRole("button", { name: "Print report" }).click();
  await expect(panel.locator("body")).toHaveAttribute("data-printed", "yes");
  await panel.screenshot({
    path: "test-results/profitReport.png",
    fullPage: true,
  });
  await panel.locator('aside nav a[href="#owner/settings"]').click();
  await page.goto("/#staff/sync");
  await expect(page.locator("dd .status")).toHaveClass(/good/);
  await expect(page.locator(".signout")).toHaveText("Sign out");
  await context.setOffline(true);
  await expect(page.locator(".signout")).toHaveText("Lock");
  await panel.reload();
  await panel.locator('.hub a[href="#owner/settings/devices"]').click();
  await panel
    .locator(".manage .recordLink")
    .filter({ hasText: "Test staff" })
    .first()
    .click();
  await expect(
    panel.getByRole("button", { name: "Revoke access" }),
  ).toHaveCount(1);
  await panel.getByRole("button", { name: "Revoke access" }).click();
  await question.getByRole("button", { name: "Revoke access" }).click();
  await expect(panel.getByText("Device access revoked")).toBeVisible();
  await context.setOffline(false);
  await expect(page.locator(".switch")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByText("Connect to the internet and sign in again."),
  ).toBeVisible();
  await expect(page.locator("input")).toHaveCount(0);
  await admin.close();
});
