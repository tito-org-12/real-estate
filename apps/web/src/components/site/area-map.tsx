"use client";
import { MapTrifold, Minus, Plus, X } from "@phosphor-icons/react";
import type { Route } from "next";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { district, photo, priceText, short } from "@/data/format";
import { KIGALI } from "@/data/places";
import { DISTRICTS, SECTORS } from "@/data/map-names";
import type { Home } from "@/data/types";

/* A view is a centre (x, y) in map units and s, pixels for each unit. Pins show the area, not the house. */
type View = { x: number; y: number; s: number };

const ALL = (small: boolean): View => ({
	x: 960,
	y: 850,
	s: small ? 0.24 : 0.33,
});

/** the view that fits these homes: Kigali when most are there, else all of Rwanda */
export function fit(list: Home[], small: boolean): View {
	const kg = list.filter((p) => KIGALI.includes(district(p)));
	const use = kg.length * 2 >= list.length && kg.length ? kg : list;
	if (!list.length || (use !== kg && list.length > 1)) return ALL(small);
	const xs = use.map((p) => p.x);
	const ys = use.map((p) => p.y);
	const [a, b, c, e] = [
		Math.min(...xs),
		Math.max(...xs),
		Math.min(...ys),
		Math.max(...ys),
	];
	return use === kg
		? {
				x: (a + b) / 2,
				y: (c + e) / 2,
				s: Math.max(
					4,
					Math.min(
						small ? 9 : 10,
						(small ? 300 : 430) / Math.max(b - a, e - c, 1),
					),
				),
			}
		: { x: xs[0], y: ys[0], s: 2.4 };
}

const clamp = (v: View): View => {
	const inKg = v.x > 1000 && v.x < 1460 && v.y > 660 && v.y < 1100;
	return {
		s: Math.max(0.18, Math.min(inKg ? 14 : 3.6, v.s)),
		x: Math.max(0, Math.min(2000, v.x)),
		y: Math.max(0, Math.min(1769, v.y)),
	};
};

function layer(v: View) {
	const put = (
		x: number,
		y: number,
		w?: number,
		h?: number,
	): React.CSSProperties => ({
		left: `calc(50% + ${((x - v.x) * v.s).toFixed(1)}px)`,
		top: `calc(50% + ${((y - v.y) * v.s).toFixed(1)}px)`,
		...(w && h
			? {
					width: `${(w * v.s).toFixed(1)}px`,
					height: `${(h * v.s).toFixed(1)}px`,
				}
			: {}),
	});
	const names =
		v.s < 0.3
			? []
			: v.s < 3.4
				? DISTRICTS.filter((n) => v.s > 1.2 || !KIGALI.includes(n[0]))
				: SECTORS.filter(
						(n) =>
							Math.abs(n[1] - v.x) * v.s < 900 &&
							Math.abs(n[2] - v.y) * v.s < 700,
					);
	return {
		put,
		wide:
			v.s <= 3.7
				? put(0, 0, 2000, 1769)
				: ({ display: "none" } as React.CSSProperties),
		near:
			v.s >= 1.6
				? put(980, 640, 500, 480)
				: ({ display: "none" } as React.CSSProperties),
		names: names.map(([t, x, y]) => ({ t, at: put(x, y) })),
	};
}

function Base({ v, children }: { v: View; children?: React.ReactNode }) {
	const m = layer(v);
	return (
		<>
			{/* biome-ignore lint/performance/noImgElement: two SVG layers placed and sized by hand; next/image adds nothing here */}
			<img alt="" draggable={false} src="/map/rwanda.svg" style={m.wide} />
			{/* biome-ignore lint/performance/noImgElement: see above */}
			<img alt="" draggable={false} src="/map/kigali.svg" style={m.near} />
			{m.names.map((n) => (
				<span key={n.t} className="t" style={n.at}>
					{n.t}
				</span>
			))}
			{children}
			<span className="src">Borders: geoBoundaries, CC BY 4.0</span>
		</>
	);
}

/** one home, a still map with one spot (the page of a home) */
function DrawnSpotMap({ home }: { home: Home }) {
	const v = {
		x: home.x,
		y: home.y,
		s: KIGALI.includes(district(home)) ? 9 : 2.4,
	};
	return (
		<div className="m still" role="img" aria-label={`Map of ${home.place}`}>
			<Base v={v}>
				<span className="spot" style={layer(v).put(home.x, home.y)} />
			</Base>
		</div>
	);
}

/** the search map: drag, zoom, pins that group when they are close */
function DrawnSearchMap({
	homes,
	hot,
	small,
}: {
	homes: Home[];
	hot: string;
	small: boolean;
}) {
	const router = useRouter();
	const [own, setOwn] = useState<View | null>(null);
	const [pin, setPin] = useState("");
	const [pulling, setPulling] = useState(false);
	const pull = useRef<{ x: number; y: number; v: View } | null>(null);
	// a new search shows its own homes again
	const key = homes.map((p) => p.id).join();
	const [seen, setSeen] = useState(key);
	if (seen !== key) {
		setSeen(key);
		setOwn(null);
		setPin("");
	}
	const v = own ?? fit(homes, small);
	const m = layer(v);
	const set = (n: View) => setOwn(clamp(n));

	const groups: { x: number; y: number; list: Home[] }[] = [];
	for (const p of homes) {
		const x = (p.x - v.x) * v.s;
		const y = (p.y - v.y) * v.s;
		if (Math.abs(x) > 900 || Math.abs(y) > 900) continue;
		const g = groups.find(
			(g) => Math.abs(g.x - x) < 54 && Math.abs(g.y - y) < 30,
		);
		if (g) g.list.push(p);
		else groups.push({ x, y, list: [p] });
	}
	const away =
		v.s > 1.2
			? homes.filter(
					(p) =>
						Math.abs(p.x - v.x) * v.s > 900 || Math.abs(p.y - v.y) * v.s > 900,
				).length
			: 0;
	const sel = homes.find((p) => p.id === pin);

	return (
		// biome-ignore lint/a11y/useSemanticElements: the map can be dragged and zoomed; a fieldset is for form fields
		<div
			className={`m ${pulling ? "pull" : ""}`}
			role="group"
			aria-label="Map of the homes"
			onPointerDown={(e) => {
				if ((e.target as HTMLElement).closest("button,.card")) return;
				pull.current = { x: e.clientX, y: e.clientY, v };
				setPulling(true);
				e.currentTarget.setPointerCapture(e.pointerId);
			}}
			onPointerMove={(e) => {
				const q = pull.current;
				if (q)
					set({
						s: q.v.s,
						x: q.v.x - (e.clientX - q.x) / q.v.s,
						y: q.v.y - (e.clientY - q.y) / q.v.s,
					});
			}}
			onPointerUp={() => {
				pull.current = null;
				setPulling(false);
			}}
			onPointerLeave={() => {
				pull.current = null;
				setPulling(false);
			}}
		>
			<Base v={v}>
				{groups.map((g) => {
					const one = g.list.length === 1;
					const p = g.list[0];
					const cx = g.list.reduce((a, q) => a + q.x, 0) / g.list.length;
					const cy = g.list.reduce((a, q) => a + q.y, 0) / g.list.length;
					const on = g.list.some((q) => q.id === hot || q.id === pin);
					return (
						<button
							key={g.list.map((q) => q.id).join()}
							type="button"
							className={`pin ${on ? "on" : ""}`}
							style={m.put(cx, cy)}
							aria-label={
								one
									? `${p.title}, ${priceText(p)}`
									: `${g.list.length} homes here`
							}
							onClick={() =>
								one ? setPin(p.id) : set({ x: cx, y: cy, s: v.s * 2.6 })
							}
						>
							{one ? short(p.amount) : `${g.list.length} homes`}
						</button>
					);
				})}
				{away > 0 && (
					<button
						type="button"
						className="far"
						onClick={() => setOwn(ALL(small))}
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
				<div className="ctl">
					<button
						type="button"
						aria-label="Zoom in"
						onClick={() => set({ ...v, s: v.s * 1.6 })}
					>
						<Plus className="ic" size={20} />
					</button>
					<button
						type="button"
						aria-label="Zoom out"
						onClick={() => set({ ...v, s: v.s / 1.6 })}
					>
						<Minus className="ic" size={20} />
					</button>
					<button
						type="button"
						aria-label="Show all of Rwanda"
						onClick={() => setOwn(ALL(small))}
					>
						<MapTrifold className="ic" size={20} />
					</button>
				</div>
			</Base>
		</div>
	);
}

/* ── The real map ───────────────────────────────────────────────────────────────
   live-map.tsx holds MapLibre, about 415 KB with its worker. It downloads only when a map is about to show:
   on a phone when someone opens the map view, on a computer after the list, on a home's page when the map
   scrolls near. While it loads the box shows the map's water colour. If it cannot start, the drawn map
   above takes its place, so search always works. */

const Live = {
	Search: dynamic(() => import("./live-map").then((m) => m.LiveSearchMap), {
		ssr: false,
		loading: () => <div className="m" aria-hidden="true" />,
	}),
	Spot: dynamic(() => import("./live-map").then((m) => m.LiveSpotMap), {
		ssr: false,
		loading: () => <div className="m still" aria-hidden="true" />,
	}),
	Pin: dynamic(() => import("./live-map").then((m) => m.LivePinMap), {
		ssr: false,
		loading: () => <div className="m" aria-hidden="true" />,
	}),
};

/** "Where is the home?" in List your home. Without the map (no WebGL, map service down) the home
    takes the centre of its sector, and the form says so. */
export function PinMap({
	center,
	value,
	onChange,
}: {
	center: [number, number];
	value: [number, number] | null;
	onChange: (p: [number, number]) => void;
}) {
	const [failed, setFailed] = useState(false);
	if (DRAWN || failed)
		return (
			<p className="p-note">
				The map could not open here, so we will use the middle of the sector.
			</p>
		);
	return (
		<div style={{ position: "relative", height: 320, borderRadius: 12, overflow: "hidden" }}>
			<Live.Pin center={center} value={value} onChange={onChange} onFail={() => setFailed(true)} />
		</div>
	);
}

/** set NEXT_PUBLIC_MAP=drawn to keep the drawn map (no map service) */
const DRAWN = process.env.NEXT_PUBLIC_MAP === "drawn";
const PHONE = "(max-width: 920px)";

/**
 * The search map. open: the phone's map view is on. On a phone the map is hidden until then,
 * so nothing is downloaded for people who only use the list.
 */
export function SearchMap({
	homes,
	hot,
	small,
	open,
}: {
	homes: Home[];
	hot: string;
	small: boolean;
	open: boolean;
}) {
	const [mounted, setMounted] = useState(false);
	const [shown, setShown] = useState(false);
	const [failed, setFailed] = useState(false);
	useEffect(() => setMounted(true), []);
	// read the screen here, not from the first render: the server renders the computer layout.
	// Once shown, the map stays, so going back to the list and to the map again is instant.
	if (mounted && !shown && (open || !window.matchMedia(PHONE).matches))
		setShown(true);
	if (DRAWN || failed)
		return <DrawnSearchMap homes={homes} hot={hot} small={small} />;
	if (!shown) return <div className="m" aria-hidden="true" />;
	return (
		<Live.Search
			homes={homes}
			hot={hot}
			small={small}
			onFail={() => setFailed(true)}
		/>
	);
}

/** the map on a home's page; it loads when it scrolls near */
export function SpotMap({ home }: { home: Home }) {
	const box = useRef<HTMLDivElement>(null);
	const [near, setNear] = useState(false);
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		const el = box.current;
		if (!el || DRAWN) return;
		const watch = new IntersectionObserver(
			(seen) => {
				if (seen.some((e) => e.isIntersecting)) {
					setNear(true);
					watch.disconnect();
				}
			},
			{ rootMargin: "400px" },
		);
		watch.observe(el);
		return () => watch.disconnect();
	}, []);
	if (DRAWN || failed) return <DrawnSpotMap home={home} />;
	return (
		<div ref={box} style={{ width: "100%", height: "100%" }}>
			{near ? (
				<Live.Spot home={home} onFail={() => setFailed(true)} />
			) : (
				<div className="m still" aria-hidden="true" />
			)}
		</div>
	);
}
