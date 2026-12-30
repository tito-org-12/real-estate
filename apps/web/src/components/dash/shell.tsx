"use client";
/* The dashboard frame: light side menu, top bar with search and notifications, phone tabs, and the panels. */
import {
	ArrowSquareOut,
	Bell,
	DotsThree,
	HouseLine,
	List,
	MagnifyingGlass,
	Question,
	User,
} from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, Suspense, useEffect, useState } from "react";
import { LogoMark } from "@/components/im/logo";
import { dash, useDash } from "@/data/dash-store";
import { useUnreadNotes } from "@/data/hooks";
import type { Role } from "@/data/dash-types";
import { HREF, ini, NAV, useMine, viewOf } from "./mine";
import { Panels } from "./panels";

/* The "View as" bar switches between the roles the person really has (buyer, and owner once they
   have a home). It shows only when there is more than one. */
const ROLES: [Role, string][] = [
	["buyer", "Buyer"],
	["owner", "Owner"],
	["agent", "Agent"],
	["agency", "Agency"],
];

export function DashShell({ children }: { children: ReactNode }) {
	const path = usePathname();
	const router = useRouter();
	const view = viewOf(path);
	const m = useMine();
	const [menu, setMenu] = useState(false);
	useEffect(() => dash.restoreRole(), []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new page closes the menu and any open panel
	useEffect(() => {
		dash.close();
		setMenu(false);
	}, [path]);
	const allowed = m.nav.some((n) => n[0] === view);
	const noteCount = useUnreadNotes().data ?? 0;
	const count = (v: string) => m.counts[v as keyof typeof m.counts] || 0;
	const curIndex = m.nav.findIndex((n) => n[0] === view);
	const PREVIEW = m.roles.length > 1;
	return (
		<div
			className="kd"
			style={
				PREVIEW ? undefined : ({ "--kd-prev": "0px" } as React.CSSProperties)
			}
		>
			{PREVIEW && (
				<div className="kd-prev">
					<span style={{ marginRight: 8, whiteSpace: "nowrap" }}>
						View as
					</span>
					{ROLES.filter(([k]) => m.roles.includes(k)).map(([k, l]) => (
						<button
							key={k}
							type="button"
							aria-pressed={m.role === k}
							onClick={() => {
								dash.setRole(k);
								router.push(HREF.home);
							}}
						>
							{l}
						</button>
					))}
				</div>
			)}
			<div className="kd-frame">
				{menu && (
					// biome-ignore lint/a11y/useKeyWithClickEvents: the dark layer closes the menu; keyboards use the links
					// biome-ignore lint/a11y/noStaticElementInteractions: see above
					<div className="kd-scrim" onClick={() => setMenu(false)} />
				)}
				<aside className={`kd-side ${menu ? "open" : ""}`}>
					<div className="kd-logo">
						<b>
							<LogoMark />
						</b>
					</div>
					<nav className="kd-nav" aria-label="Dashboard">
						{m.nav.map(([v, label, Icon]) => (
							<Link
								key={v}
								href={HREF[v]}
								aria-current={v === view ? "page" : undefined}
								onClick={() => setMenu(false)}
							>
								<Icon className="ic" size={20} />
								<span>{label}</span>
								{count(v) > 0 && (
									<i className="kd-count" style={{ fontStyle: "normal" }}>
										{count(v)}
									</i>
								)}
							</Link>
						))}
						<hr />
						<button
							type="button"
							onClick={() => {
								setMenu(false);
								dash.open({ k: "help" });
							}}
						>
							<Question className="ic" size={20} />
							<span>How this page works</span>
						</button>
						<Link href="/">
							<ArrowSquareOut className="ic" size={20} />
							<span>Open the website</span>
						</Link>
					</nav>
					<div className="kd-user">
						<span className="k-av">{ini(m.me.name)}</span>
						<div>
							{m.me.name}
							<small>{m.me.sub}</small>
						</div>
					</div>
				</aside>

				<div className="kd-main">
					<header className="kd-top">
						<button
							type="button"
							className="kd-icon kd-menu"
							aria-label="Open menu"
							onClick={() => setMenu(true)}
						>
							<List className="ic" size={22} />
						</button>
						<Find />
						<div style={{ flex: 1 }} />
						<button
							type="button"
							className="kd-icon"
							aria-label="Notifications"
							onClick={dash.readNotes}
						>
							<Bell className="ic" size={22} />
							{noteCount > 0 && <span className="kd-dot">{noteCount}</span>}
						</button>
					</header>
					<main className="kd-body">
						{allowed ? (
							<Suspense>{children}</Suspense>
						) : (
							<div className="k-empty">
								<h3 className="k-h3">This page is not in your dashboard</h3>
								<p className="k-p">Go back to your overview.</p>
								<Link className="k-btn" href={HREF.home}>
									Open overview
								</Link>
							</div>
						)}
					</main>
				</div>
			</div>

			<nav className="kd-tabs" aria-label="Main">
				{m.nav.slice(0, 4).map(([v, label, Icon, short]) => (
					<Link
						key={v}
						href={HREF[v]}
						aria-current={v === view ? "page" : undefined}
					>
						<Icon className="ic" size={22} />
						{count(v) > 0 && <span className="kd-dot">{count(v)}</span>}
						{short ?? label}
					</Link>
				))}
				<button
					type="button"
					aria-current={curIndex > 3 ? "page" : undefined}
					onClick={() => setMenu(true)}
				>
					<DotsThree className="ic" size={22} />
					More
				</button>
			</nav>
			<Panels view={view} />
		</div>
	);
}

/* search across pages, homes and people of this dashboard */
function Find() {
	const m = useMine();
	const router = useRouter();
	const [q, setQ] = useState("");
	const [on, setOn] = useState(false);
	const w = q.trim().toLowerCase();
	type Hit = { t: string; d: string; icon: ReactNode; go: () => void };
	const done = () => {
		setQ("");
		setOn(false);
	};
	const pool: Hit[] = [
		...NAV[m.role].map(([v, label, Icon]) => ({
			t: label,
			d: "Page",
			icon: <Icon className="ic" size={20} />,
			go: () => router.push(HREF[v] as Route),
		})),
		...(m.isBuyer
			? m.s.saved.map((i) => m.home(i)).filter((l) => !!l)
			: m.listings
		).map((l) => ({
			t: l.title,
			d: `${l.sector}, ${l.district}`,
			icon: <HouseLine className="ic" size={20} />,
			go: () =>
				m.isBuyer
					? router.push(HREF.saved)
					: dash.open({ k: "home", id: l.id }),
		})),
		...m.leads.map((l) => ({
			t: l.name,
			d: `Enquiry about ${m.title(l.home)}`,
			icon: <User className="ic" size={20} />,
			go: () => dash.open({ k: "lead", id: l.id }),
		})),
	];
	const got = w
		? pool.filter((x) => `${x.t} ${x.d}`.toLowerCase().includes(w)).slice(0, 7)
		: [];
	const pick = (h: Hit) => {
		done();
		h.go();
	};
	return (
		<div className="kd-search">
			<MagnifyingGlass className="ic" size={20} />
			<input
				className="k-input"
				type="search"
				aria-label="Search your dashboard"
				placeholder="Search homes, people and pages"
				value={q}
				onChange={(e) => {
					setQ(e.target.value);
					setOn(true);
				}}
				onBlur={() => setOn(false)}
				onKeyDown={(e) => {
					if (e.key === "Enter" && got[0]) pick(got[0]);
					if (e.key === "Escape") done();
				}}
			/>
			{on && w && (
				<div className="w-sug" role="listbox">
					{got.map((h) => (
						<button
							key={`${h.d}-${h.t}`}
							type="button"
							onMouseDown={() => pick(h)}
						>
							{h.icon}
							<span>
								<b>{h.t}</b>
								<small>{h.d}</small>
							</span>
						</button>
					))}
					{!got.length && <p>Nothing found. Try a name or a place.</p>}
				</div>
			)}
		</div>
	);
}
