"use client";
/* The real map (MapLibre, OpenStreetMap data). Loaded only when a map is about to show: see area-map.tsx.
   The pins, the card and the buttons are the design's own (.m .pin, .card, .ctl), drawn over the map. */
import "maplibre-gl/dist/maplibre-gl.css";
import { MapTrifold, Minus, Plus, X } from "@phosphor-icons/react";
import {
	getVersion,
	type LngLatBoundsLike,
	Map as MapLibre,
	Marker,
	setWorkerUrl,
} from "maplibre-gl";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useReducer, useRef, useState } from "react";
import { district, photo, priceText, short } from "@/data/format";
import { RWANDA } from "@/data/geo";
import { KIGALI } from "@/data/places";
import type { Home } from "@/data/types";

/* the worker is served from public/ (scripts/copy-map-worker.mjs) */
setWorkerUrl(`/maplibre/maplibre-gl-worker.mjs?v=${getVersion()}`);

/* OpenFreeMap needs no key. Another provider (MapTiler, or our own tiles) only changes these two addresses. */
const STYLE = {
	light:
		process.env.NEXT_PUBLIC_MAP_STYLE_LIGHT ??
		"https://tiles.openfreemap.org/styles/positron",
	dark:
		process.env.NEXT_PUBLIC_MAP_STYLE_DARK ??
		"https://tiles.openfreemap.org/styles/dark",
};

const calm = () =>
	window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const motion = () => ({ duration: calm() ? 0 : 450 });

/** land and water take the design's colours, so the map matches the page in light and dark */
function tint(map: MapLibre, el: HTMLElement) {
	const css = getComputedStyle(el);
	const t = (n: string) => css.getPropertyValue(n).trim();
	if (map.getLayer("background") && t("--ground"))
		map.setPaintProperty("background", "background-color", t("--ground"));
	if (map.getLayer("water") && t("--water"))
		map.setPaintProperty("water", "fill-color", t("--water"));
}

/**
 * Make the map in this box, following the theme. Calls onFail when the map cannot start
 * (no WebGL, the map service is down or too slow), so the drawn map can take its place.
 */
function useLiveMap(
	box: React.RefObject<HTMLDivElement | null>,
	start: (map: MapLibre) => void,
	onFail: () => void,
	opts: { interactive: boolean },
) {
	const { resolvedTheme } = useTheme();
	const dark = resolvedTheme === "dark";
	const ref = useRef<MapLibre | null>(null);
	const [ready, setReady] = useState(false);
	const first = useRef({ start, onFail, dark });
	// biome-ignore lint/correctness/useExhaustiveDependencies: the map is made once; the theme is followed below
	useEffect(() => {
		const el = box.current;
		if (!el) return;
		let map: MapLibre;
		try {
			map = new MapLibre({
				container: el,
				style: first.current.dark ? STYLE.dark : STYLE.light,
				bounds: RWANDA,
				interactive: opts.interactive,
				attributionControl: { compact: true },
				dragRotate: false,
				pitchWithRotate: false,
				touchPitch: false,
			});
		} catch {
			first.current.onFail();
			return;
		}
		map.touchZoomRotate?.disableRotation();
		ref.current = map;
		let loaded = false;
		const slow = window.setTimeout(() => {
			if (!loaded) first.current.onFail();
		}, 15000);
		map.on("style.load", () => tint(map, el));
		map.on("error", () => {
			// once the map is up, a missing tile is not a reason to drop it
			if (!loaded) first.current.onFail();
		});
		map.once("load", () => {
			loaded = true;
			window.clearTimeout(slow);
			first.current.start(map);
			setReady(true);
		});
		return () => {
			window.clearTimeout(slow);
			map.remove();
			ref.current = null;
		};
	}, []);
	useEffect(() => {
		const map = ref.current;
		if (map && ready) map.setStyle(dark ? STYLE.dark : STYLE.light);
	}, [dark, ready]);
	return { map: ref, ready };
}

/** the view for these homes: Kigali when most are there, else all of Rwanda */
function fitHomes(map: MapLibre, homes: Home[], small: boolean, now = false) {
	const kg = homes.filter((p) => KIGALI.includes(district(p)));
	const use = kg.length * 2 >= homes.length && kg.length ? kg : homes;
	const pad = small ? 48 : 72;
	const how = now ? { duration: 0 } : motion();
	if (!homes.length || (use !== kg && homes.length > 1))
		return map.fitBounds(RWANDA, { padding: 24, ...how });
	if (use.length === 1)
		return map.easeTo({
			center: [use[0].lng, use[0].lat],
			zoom: use === kg ? 13.5 : 11,
			...how,
		});
	const lngs = use.map((p) => p.lng);
	const lats = use.map((p) => p.lat);
	const b: LngLatBoundsLike = [
		[Math.min(...lngs), Math.min(...lats)],
		[Math.max(...lngs), Math.max(...lats)],
	];
	map.fitBounds(b, { padding: pad, maxZoom: 14, ...how });
}

function Zoom({
	map,
	all,
}: {
	map: React.RefObject<MapLibre | null>;
	all?: () => void;
}) {
	return (
		<div className="ctl">
			<button
				type="button"
				aria-label="Zoom in"
				onClick={() => map.current?.zoomIn(motion())}
			>
				<Plus className="ic" size={20} />
			</button>
			<button
				type="button"
				aria-label="Zoom out"
				onClick={() => map.current?.zoomOut(motion())}
			>
				<Minus className="ic" size={20} />
			</button>
			{all && (
				<button type="button" aria-label="Show all of Rwanda" onClick={all}>
					<MapTrifold className="ic" size={20} />
				</button>
			)}
		</div>
	);
}

/** the search map: drag, zoom, pins that group when they are close */
export function LiveSearchMap({
	homes,
	hot,
	small,
	onFail,
}: {
	homes: Home[];
	hot: string;
	small: boolean;
	onFail: () => void;
}) {
	const router = useRouter();
	const box = useRef<HTMLDivElement>(null);
	const list = useRef(homes);
	list.current = homes;
	const [, redraw] = useReducer((n: number) => n + 1, 0);
	const [pin, setPin] = useState("");
	const { map, ready } = useLiveMap(
		box,
		(m) => {
			fitHomes(m, list.current, small, true);
			m.on("move", redraw);
			m.on("resize", redraw);
		},
		onFail,
		{ interactive: true },
	);
	// a new search shows its own homes again
	const key = homes.map((p) => p.id).join();
	const [seen, setSeen] = useState(key);
	if (seen !== key) {
		setSeen(key);
		setPin("");
	}
	// biome-ignore lint/correctness/useExhaustiveDependencies: refit only when the list of homes changes
	useEffect(() => {
		if (ready && map.current) fitHomes(map.current, homes, small);
	}, [key, ready]);

	const m = ready ? map.current : null;
	const groups: { x: number; y: number; list: Home[] }[] = [];
	let away = 0;
	if (m) {
		const w = m.getContainer().clientWidth;
		const h = m.getContainer().clientHeight;
		const bounds = m.getBounds();
		for (const p of homes) {
			if (!bounds.contains([p.lng, p.lat])) {
				away++;
				continue;
			}
			const { x, y } = m.project([p.lng, p.lat]);
			if (x < -60 || y < -60 || x > w + 60 || y > h + 60) continue;
			const g = groups.find(
				(g) => Math.abs(g.x - x) < 54 && Math.abs(g.y - y) < 30,
			);
			if (g) g.list.push(p);
			else groups.push({ x, y, list: [p] });
		}
	}
	const sel = homes.find((p) => p.id === pin);
	const all = () =>
		map.current?.fitBounds(RWANDA, { padding: 24, ...motion() });

	return (
		// biome-ignore lint/a11y/useSemanticElements: the map can be dragged and zoomed; a fieldset is for form fields
		<div className="m" role="group" aria-label="Map of the homes">
			<div ref={box} style={{ position: "absolute", inset: 0 }} />
			{m && (
				<div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
					{groups.map((g) => {
						const one = g.list.length === 1;
						const p = g.list[0];
						const on = g.list.some((q) => q.id === hot || q.id === pin);
						const lng = g.list.reduce((a, q) => a + q.lng, 0) / g.list.length;
						const lat = g.list.reduce((a, q) => a + q.lat, 0) / g.list.length;
						return (
							<button
								key={g.list.map((q) => q.id).join()}
								type="button"
								className={`pin ${on ? "on" : ""}`}
								style={{ left: g.x, top: g.y, pointerEvents: "auto" }}
								aria-label={
									one
										? `${p.title}, ${priceText(p)}`
										: `${g.list.length} homes here`
								}
								onClick={() =>
									one
										? setPin(p.id)
										: m.easeTo({
												center: [lng, lat],
												zoom: m.getZoom() + 1.4,
												...motion(),
											})
								}
							>
								{one ? short(p.amount) : `${g.list.length} homes`}
							</button>
						);
					})}
				</div>
			)}
			{m && away > 0 && m.getZoom() > 8.6 && (
				<button
					type="button"
					className="far"
					onClick={() => fitHomes(m, homes, small)}
				>
					{`${away}${away === 1 ? " more home" : " more homes"} outside this map`}
				</button>
			)}
			{sel && (
				// biome-ignore lint/a11y/useKeyWithClickEvents: the pin that opened this card is the keyboard way in; the name opens the home
				// biome-ignore lint/a11y/noStaticElementInteractions: see above
				<div
					className="card"
					onClick={() => router.push(`/homes/${sel.id}` as Route)}
				>
					<div
						className="k-pic"
						style={{
							width: 112,
							aspectRatio: "4/3",
							flex: "none",
							backgroundImage: `url('${photo(sel.photos[0])}')`,
						}}
					/>
					<div style={{ minWidth: 0, flex: 1 }}>
						<b className="t-title">{priceText(sel)}</b>
						<div className="t-text">{sel.title}</div>
						<div className="k-small">{sel.place}</div>
					</div>
					<button
						type="button"
						className="kd-icon"
						aria-label="Close"
						onClick={(e) => {
							e.stopPropagation();
							setPin("");
						}}
					>
						<X className="ic" size={20} />
					</button>
				</div>
			)}
			<Zoom map={map} all={all} />
		</div>
	);
}

/** about 400 m around the home, as a ring of points */
const area = (lng: number, lat: number, metres = 400) => {
	const ring: [number, number][] = [];
	const dLat = metres / 111320;
	const dLng = dLat / Math.cos((lat * Math.PI) / 180);
	for (let i = 0; i <= 48; i++) {
		const a = (i / 48) * 2 * Math.PI;
		ring.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
	}
	return ring;
};

/** one home: a map that keeps still, with a soft circle over the area (never the door) */
export function LiveSpotMap({
	home,
	onFail,
}: {
	home: Home;
	onFail: () => void;
}) {
	const box = useRef<HTMLDivElement>(null);
	const kigali = KIGALI.includes(district(home));
	const { map } = useLiveMap(
		box,
		(m) => {
			const draw = () => {
				if (m.getSource("area")) return;
				const brand =
					getComputedStyle(m.getContainer())
						.getPropertyValue("--brand")
						.trim() || "#1f3f7a";
				m.addSource("area", {
					type: "geojson",
					data: {
						type: "Feature",
						properties: {},
						geometry: {
							type: "Polygon",
							coordinates: [area(home.lng, home.lat)],
						},
					},
				});
				m.addLayer({
					id: "area-fill",
					type: "fill",
					source: "area",
					paint: { "fill-color": brand, "fill-opacity": 0.16 },
				});
				m.addLayer({
					id: "area-line",
					type: "line",
					source: "area",
					paint: { "line-color": brand, "line-width": 2 },
				});
			};
			m.jumpTo({ center: [home.lng, home.lat], zoom: kigali ? 14 : 12 });
			draw();
			// a new style (light or dark) starts empty
			m.on("style.load", draw);
		},
		onFail,
		{ interactive: false },
	);
	return (
		// biome-ignore lint/a11y/useSemanticElements: a map with zoom buttons; a fieldset is for form fields
		<div className="m still" role="group" aria-label={`Map of ${home.place}`}>
			<div ref={box} style={{ position: "absolute", inset: 0 }} />
			<Zoom map={map} />
		</div>
	);
}

/** "Where is the home?": the owner taps the map or drags the pin. The point stays private:
    the public sees a point moved 200 to 400 m (packages/api/src/lib/geo.ts) */
export function LivePinMap({
	center,
	value,
	onChange,
	onFail,
}: {
	center: [number, number];
	value: [number, number] | null;
	onChange: (p: [number, number]) => void;
	onFail: () => void;
}) {
	const box = useRef<HTMLDivElement>(null);
	const pin = useRef<Marker | null>(null);
	const change = useRef(onChange);
	change.current = onChange;
	const place = (m: MapLibre, lat: number, lng: number) => {
		if (!pin.current) {
			pin.current = new Marker({ draggable: true }).setLngLat([lng, lat]).addTo(m);
			pin.current.on("dragend", () => {
				const p = pin.current?.getLngLat();
				if (p) change.current([p.lat, p.lng]);
			});
		} else pin.current.setLngLat([lng, lat]);
	};
	const { map } = useLiveMap(
		box,
		(m) => {
			const [lat, lng] = value ?? center;
			m.jumpTo({ center: [lng, lat], zoom: value ? 16 : 14 });
			if (value) place(m, value[0], value[1]);
			m.on("click", (e) => {
				place(m, e.lngLat.lat, e.lngLat.lng);
				change.current([e.lngLat.lat, e.lngLat.lng]);
			});
		},
		onFail,
		{ interactive: true },
	);
	// a new district or sector moves the map there, until a pin is put
	useEffect(() => {
		const m = map.current;
		if (m && !pin.current) m.jumpTo({ center: [center[1], center[0]], zoom: 14 });
	}, [center, map]);
	return (
		// biome-ignore lint/a11y/useSemanticElements: a map with zoom buttons; a fieldset is for form fields
		<div className="m" role="group" aria-label="Put the pin where the home is">
			<div ref={box} style={{ position: "absolute", inset: 0 }} />
			<Zoom map={map} />
		</div>
	);
}
