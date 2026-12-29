# Web app (Imitungo Market)

The look and words come from the Claude Design project "Imitungo Market". Its rule book is copied unchanged in
[docs/design-rules.md](docs/design-rules.md). Read it before changing any screen. When it and this file disagree, it wins,
except for the points under "Differences from the design".

## Where things are

- `src/styles/imitungo.css`, `imitungo-public.css`: the design's stylesheet. Use its classes (`k-*`, `w-*`, `kd-*`, `p-*`, `m`)
  and tokens (`--brand`, `--pad`, `--r`...). Do not write fonts, colours, corners or new spacing numbers in components.
  Tailwind is there for one-off layout only; the design CSS wins over it on the same element.
- `src/styles/imitungo-dark.css`: dark mode. It only gives the same tokens other values, it adds no classes.
- `src/components/im/`: shared parts (logo, home card, heart, side panel, dialog, toast, tip, field, theme choice).
- `src/components/site/`: the website (`app/(site)`), inside `<div class="site pub">` (Inter and EB Garamond).
- `src/components/dash/`: the dashboard (`app/dashboard`), Archivo. `mine.ts` decides what each role sees.
  `table.tsx` is the table of the dashboard and of Admin (tabs, search, rows, pager).
- `src/components/admin/`: Admin for staff (`app/admin`). `nav.ts` holds the pages, their addresses, the menu counts and
  To do; `CAN` in `src/data/sample/admin.ts` says which pages each staff role (Admin, Home checker, Support, Editor) opens.
- `src/data/`: types, sample data and the stores. Pages read data only through `hooks.ts`, `store.ts`, `dash-store.ts` and `admin-store.ts`.
  At integration these call the API (`src/utils/orpc.ts`); search for `TODO(integration)`.
- Icons: `@phosphor-icons/react`, regular weight. No other icon set.
- Maps: `src/components/site/area-map.tsx` decides which map shows; `live-map.tsx` is the real map (MapLibre, map
  tiles from OpenFreeMap, OpenStreetMap data). The real map downloads only when it is about to show (phone: after
  "Map"; home page: when it scrolls near). Without WebGL, or if the map service fails, the drawn map
  (`public/map/*.svg`) takes its place. MapLibre's worker is copied to `public/maplibre/` by
  `scripts/copy-map-worker.mjs` before `dev` and `build`.
  Settings: `NEXT_PUBLIC_MAP_STYLE_LIGHT` / `NEXT_PUBLIC_MAP_STYLE_DARK` (another map provider),
  `NEXT_PUBLIC_MAP=drawn` (drawn map only). Keep the map credit visible: the providers require it.

## Rules for code

- The page, tab and filters live in the address (`useParam`, `useFilters` in `src/lib/link-state.ts`). A search box that
  writes the address uses `useDraft`, so typing is not slowed by the router.
- Forms keep what people type (`useKept`, session storage). Errors sit under the field (`k-err`, `role="alert"`).
- One panel at a time. A question (confirm) replaces the open panel.
- Write a class that is added on a condition with a space before `${`: `` `k-chip ${on ? "on" : ""}` ``.
  `biome check --write` (also run by `pnpm check` and lint-staged) sorts classes and strips the space in
  `` `k-chip${on ? " on" : ""}` ``, which joins the two names into one.
- Check every screen at 1440 and 390 wide, in light and dark.

## Differences from the design

- Dark mode, asked for by the owner. The design has light only.
- The dashboard's "Preview as" bar and Admin's "Preview staff role" bar (switching the sample person) show only in
  development or with `NEXT_PUBLIC_PREVIEW_ROLES=1`.
- Admin: the menu hides pages a role cannot open, and opening one by its address shows "Your role cannot open this page".
  This is only for the look; at integration the server must check the staff role on every page and action.
- A real map (the design draws one). Homes show near their area, never at the door; the home page shows a
  circle about 400 m wide.
- Admin: Add staff also refuses an email that is already on the staff list.
