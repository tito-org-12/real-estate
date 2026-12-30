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
  To do. Which pages each staff role opens is `CAN` in `packages/api/src/permissions.ts`, which the API also uses;
  Admin reads it from the API (`staff.team.list`, `me.get`). Page names and help text are in `src/data/admin-pages.ts`.
  `two-step.tsx` asks staff for an authenticator code when Admin settings turn two-step sign-in on.
- `src/data/`: types, the stores and the hooks. Every screen reads real data: pages read it only through `hooks.ts`,
  `dash-data.ts` and `admin-data.ts` (queries) and `store.ts`, `dash-store.ts`, `admin-store.ts` (actions), which call
  the API (`src/utils/orpc.ts`). `from-api.ts` turns the API's words into the design's. Only the help text and FAQ
  (`help.ts`) and the map's place names (`map-names.ts`) are written in code. There is no sample data.
- Admin settings reach the website through `useSite()` (`site.status`, kept 1 minute): closed for repairs
  (`components/im/closed.tsx`), agents per owner request, hours to answer, whether agents give their ID.
- Talking to the API: the browser calls this website's own `/rpc` and `/api/auth`, which `next.config.ts` passes to
  the API server (`SERVER_URL`), so the sign-in cookie belongs to this website. Server code (layouts) reads the
  person with `getMe()` in `src/lib/session.ts`. Sign-in is `src/lib/auth-client.ts` (code by email).
- `photo()` in `src/data/format.ts` gives a photo's address: a plain name (the seed's homes, the first guides) is
  under `public/photos`, anything else is a Cloudinary upload.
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
- The dashboard's "View as" bar switches only between the roles the person really has (`me.get` roles).
- Admin: the menu hides pages a role cannot open, and opening one by its address shows "Your role cannot open this page".
  This is only for the look: the API checks the staff role on every call, and `app/admin/layout.tsx` lets in only staff.
- A real map (the design draws one). Homes show near their area, never at the door; the home page shows a
  circle about 400 m wide.
- Admin: Add staff also refuses an email that is already on the staff list.
