/* MapLibre draws the map in a web worker. Next does not bundle that file, so it is served from public/
   and src/components/site/live-map.tsx points MapLibre at it. Runs before dev and build, so it always
   matches the installed maplibre-gl. */
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json"));
const out = join(import.meta.dirname, "..", "public", "maplibre");
mkdirSync(out, { recursive: true });
copyFileSync(
	join(dist, "dist", "maplibre-gl-worker.mjs"),
	join(out, "maplibre-gl-worker.mjs"),
);
