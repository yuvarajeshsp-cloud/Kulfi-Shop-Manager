# Proposed interface
White surfaces, off-white background, charcoal text, deep teal primary actions. Subtle borders, consistent rounding and spacing. Minimum 44 px targets, visible keyboard focus, text and icons alongside green success, amber warning or red shortage indicators. Allow labels to wrap. Use Noto Sans families and check each Indian script at phone widths.

Owner sidebar • Dashboard, Inventory, Products, Purchases, Daily Operations, Staff, Salary, Expenses, Reports, Settings.
Mobile • Home opens dashboard. Stock groups inventory, movements, restock, products and purchases. Daily groups issue, verification, closing and reopening. Staff opens profiles and devices. More contains salary, expenses, reports and settings.

Staff • Today’s Stock → Return Stock → Collection → Submit Day. Sync Status and Language Settings remain accessible. One prominent next action. Show local save and server acknowledgement separately. Keep cost, wastage and owner controls out of staff views.

## Section 03
The first-run owner setup screen and shared sign-in page replace the unauthenticated preview selector. The owner and staff options select a login method only. Actual navigation comes from the verified role. Staff management handles pay configuration, account and device controls. Settings controls default language and device review. Five locale bundles include field labels, warnings, actionable status and errors.

## Record navigation • 18 December 2026
Open record modules on their list. Place the primary Add action at the top when creation is authorized. Use RecordLink, AddRecord and Facts in apps/web/src/Records.tsx. Row content should identify the record and summarize the main quantity, amount or status. Use a single native link with a chevron so the whole row supports touch, Tab and Enter. Do not nest buttons in links. Use a stable ID in the route. Details show values before actions. Offer Edit only where permitted. Read-only and irreversible records remain protected. Back returns to the parent list. Keep list access distinct from forms and test browser Back, direct loads, keyboard navigation, small screens and localized labels. When creation depends on another workflow, link to that workflow, such as New purchase from Inventory. Do not add manual creation to system-generated records.

## Section 08

Collection and Submit day use the staff session list and detail routes. Owner Daily operations provides Review day, Save review, Close day, View settlement, Reopen day and Audit history. Inventory links to the Shop wastage list, with an add action and record details. All quantities and money remain visible before confirmation.

## Section 09
Salary and Expenses follow the list-first pattern with separate entry and detail screens. Salary balances precede transaction history. Reversals require a reason and confirmation.

## Section 10
Smart restock opens from Inventory. Product rows link to details and safety settings. The separate editable list offers an explicit WhatsApp link.

## Section 11
Dashboard uses compact linked metrics. Reports use date controls, accessible bar charts and scrollable tables. Print styles show the complete fetched report.

## Compact mobile layout

At widths up to 900 px, use a single sticky header row with the brand, account menu, sync status and language picker. Keep the date on the start page and omit repeated header dates on other screens. Use compact panel padding, two-column dashboard metrics and a short bottom navigation bar. Hide decorative sign-in art on small screens. Preserve keyboard focus and accessible names. Desktop navigation retains its sidebar.

## Dashboard analytics
Use responsive SVG trends and donut charts with visible legends, accessible daily values and shared date filters. Keep secondary charts in the More analytics disclosure on mobile and desktop.

## Version 22 • 18 December 2026
These changes supersede earlier guidance for configuration links and headers. Products and Staff expose lists and read-only details. Owner configuration forms live under Settings. The owner header language shortcut opens Settings → Language. Staff have a separate personal language screen. Sign-in retains language selection. Dashboard filters, report dates, restock analysis windows and editable order quantities are temporary workflow controls.

At widths over 900 px, Reports expands inside the sidebar. Each child link loads a report in the workspace and carries aria-current when selected. Smaller layouts use More → Reports and a full-width report list. The startup splash uses the approved V2 GIF on white, with a static mark for reduced motion. On normal refresh it remains for 1.45 seconds after session readiness. Inline status graphics use localized alternative text.

## Version 23 • Compact heading and profile
Use one centered heading row in the content panel for owner and staff. Non-root pages provide a 44 px back arrow next to the title with the translated accessible name and tooltip. The desktop header shows the date at left. Mobile keeps the date on the start screen. Place the profile control last at the right edge after sync and language. Its disclosure contains the signed-in name, role and Sign out or offline Lock. Dismiss it with Escape, outside interaction or navigation.

## Version 24 • Page actions
Use PageActions within the signed-in shell for page-level commands. The start and end slots flank a centered heading. Keep Back beside the heading. On phones, Dashboard shows the period selector and a labeled Refresh icon alongside the heading. Extra controls can wrap below it. Custom dates are shown only when selected. Keep table filters, record actions, submission buttons, pagination and print or share actions with the data they affect.

## Version 25 • Dashboard preferences
In Settings → Dashboard, use one flexible chart label column and two 44 px arrow columns. Keep each checkbox beside its label and allow longer names to wrap. Scope these sizes to the dashboard preference rows.

## Version 26 • Loading images
Only product photos use the 52 px cropped thumbnail style. Preserve the square aspect ratio of the full loading image at 124 px, scaling down in smaller containers. Inline busy indicators remain 32 px. Keep text status spacing off loading pictures.
