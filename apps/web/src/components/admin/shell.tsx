"use client";
/* The Admin frame: side menu with the pages this staff role can open, the search, phone tabs and the panels. */
import {
	ArrowSquareOut,
	DotsThree,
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
import { admin, useAdmin } from "@/data/admin-store";
import type { StaffRole } from "@/data/admin-types";
import { CAN, PAGES } from "@/data/sample/admin";
import { HREF, ICON, ini, useAdminNav, viewOf } from "./nav";
import { AdminPanels } from "./panels";

/* The design's "Preview staff role" bar switches the sample staff member. It is not part of the product:
   it shows only in development, or when NEXT_PUBLIC_PREVIEW_ROLES=1. */
const PREVIEW =
	process.env.NODE_ENV !== "production" ||
	process.env.NEXT_PUBLIC_PREVIEW_ROLES === "1";

export function AdminShell({ children }: { children: ReactNode }) {
	const path = usePathname();
	const router = useRouter();
	const view = viewOf(path);
	const { staff, nav } = useAdminNav();
	const me = useAdmin(
		(s) => s.team.find((t) => t.role === s.staff) ?? s.team[0],
	);
	const [menu, setMenu] = useState(false);
	useEffect(() => admin.restoreStaff(), []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new page closes the menu and any open panel
	useEffect(() => {
		admin.close();
		setMenu(false);
	}, [path]);
	const allowed = nav.some((n) => n.v === view);
	const curIndex = nav.findIndex((n) => n.v === view);
	return (
		<div
			className="kd"
			style={
				PREVIEW ? undefined : ({ "--kd-prev": "0px" } as React.CSSProperties)
			}
		>
			{PREVIEW && (
				<div className="kd-prev">
					<Link href="/dashboard">Dashboards</Link>
					<span style={{ margin: "0 8px 0 16px", whiteSpace: "nowrap" }}>
						Preview staff role
					</span>
					{(Object.keys(CAN) as StaffRole[]).map((k) => (
						<button
							key={k}
							type="button"
							aria-pressed={staff === k}
							onClick={() => {
								admin.setStaff(k);
								router.push(HREF.home);
							}}
						>
							{k}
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
					<nav className="kd-nav" aria-label="Admin">
						{nav.map(({ v, label, Icon, count }) => (
							<Link
								key={v}
								href={HREF[v]}
								aria-current={v === view ? "page" : undefined}
								onClick={() => setMenu(false)}
							>
								<Icon className="ic" size={20} />
								<span>{label}</span>
								{count > 0 && (
									<i className="kd-count" style={{ fontStyle: "normal" }}>
										{count}
									</i>
								)}
							</Link>
						))}
						<hr />
						<button
							type="button"
							onClick={() => {
								setMenu(false);
								admin.open({ k: "help" });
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
						<span className="k-av">{ini(me.name)}</span>
						<div>
							{me.name}
							<small>{me.role}</small>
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
					</header>
					<main className="kd-body">
						{allowed ? (
							<Suspense>{children}</Suspense>
						) : (
							<div className="k-empty">
								<h3 className="k-h3">Your role cannot open this page</h3>
								<p className="k-p">Ask an admin if you need it.</p>
								<Link className="k-btn" href={HREF.home}>
									Open overview
								</Link>
							</div>
						)}
					</main>
				</div>
			</div>

			<nav className="kd-tabs" aria-label="Main">
				{nav.slice(0, 4).map(({ v, short, Icon, count }) => (
					<Link
						key={v}
						href={HREF[v]}
						aria-current={v === view ? "page" : undefined}
					>
						<Icon className="ic" size={22} />
						{count > 0 && <span className="kd-dot">{count}</span>}
						{short}
					</Link>
				))}
				{nav.length > 4 && (
					<button
						type="button"
						aria-current={curIndex > 3 ? "page" : undefined}
						onClick={() => setMenu(true)}
					>
						<DotsThree className="ic" size={22} />
						More
					</button>
				)}
			</nav>
			<AdminPanels view={view} />
		</div>
	);
}

/* search across the pages, homes, agents and people this role can open */
function Find() {
	const router = useRouter();
	const { can } = useAdminNav();
	const homes = useAdmin((s) => s.homes);
	const agents = useAdmin((s) => s.agents);
	const users = useAdmin((s) => s.users);
	const [q, setQ] = useState("");
	const [on, setOn] = useState(false);
	const w = q.trim().toLowerCase();
	type Hit = { t: string; d: string; icon: ReactNode; go: () => void };
	const done = () => {
		setQ("");
		setOn(false);
	};
	const icon = (I: typeof User) => <I className="ic" size={20} />;
	const pool: Hit[] = [
		...can.map((v) => ({
			t: PAGES[v],
			d: "Page",
			icon: icon(ICON[v]),
			go: () => router.push(HREF[v]),
		})),
		...(can.includes("listings")
			? homes.map((h) => ({
					t: h.title,
					d: h.place,
					icon: icon(ICON.listings),
					go: () => admin.open({ k: "home", id: h.id }),
				}))
			: []),
		...(can.includes("agents")
			? agents.map((a) => ({
					t: a.name,
					d: `Agent, ${a.agency}`,
					icon: icon(ICON.agents),
					go: () => admin.open({ k: "agent", name: a.name }),
				}))
			: []),
		...(can.includes("users")
			? users.map((u) => ({
					t: u.name,
					d: `${u.kind}, ${u.phone}`,
					icon: icon(User),
					go: () =>
						router.push(
							`${HREF.users}?q=${encodeURIComponent(u.name)}` as Route,
						),
				}))
			: []),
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
				aria-label="Search Admin"
				placeholder="Search homes, agents, people and pages"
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
