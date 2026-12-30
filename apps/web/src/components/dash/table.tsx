"use client";
/* The table of the dashboard and of Admin: tabs, a search, the rows, and a pager when asked.
   The tab, the search word and the page stay in the address. */
import { CaretRight } from "@phosphor-icons/react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useParam, useSetParams } from "@/lib/link-state";
import { useDraft } from "@/lib/use-draft";
import { needsTag, tagOf } from "./mine";

/** tag: the badge class; leave it out to use the dashboard's badge rule, "" for plain text */
export type Cell = { l: string; v: string; s?: string; tag?: string };
export type Row = {
	key: string;
	open?: () => void;
	pic?: string;
	av?: string;
	a: string;
	a2: string;
	cells: Cell[];
	acts?: { t: string; go: () => void; bad?: boolean }[];
};

export const hit = (q: string, ...x: (string | undefined)[]) => {
	const w = q.trim().toLowerCase();
	return !w || x.join(" ").toLowerCase().includes(w);
};

const badgeOf = (c: Cell) =>
	c.tag !== undefined
		? c.tag
		: needsTag(c.v) && c.l !== "Message"
			? tagOf(c.v)
			: "";

export function Table({
	title,
	cta,
	tabs,
	tab,
	setTab,
	find,
	q,
	setQ,
	cls,
	heads,
	rows,
	empty,
	extra,
	board,
	pageSize,
}: {
	title: string;
	cta?: ReactNode;
	tabs: string[];
	tab: string;
	setTab: (t: string) => void;
	find: string;
	q: string;
	setQ: (q: string) => void;
	cls: string;
	heads: string[];
	rows: Row[];
	empty: [string, string];
	extra?: ReactNode;
	board?: ReactNode;
	/** rows on one page; leave it out to show every row */
	pageSize?: number;
}) {
	const filtered = !!q.trim() || tab !== "All";
	const [pageText, setPage] = useParam("page", "1");
	const setMany = useSetParams();
	/* with pages, a new tab or search word starts again at page 1; the keys are then tab, q and page */
	const [draft, change] = useDraft(
		q,
		pageSize ? (v) => setMany({ q: v, page: null }) : setQ,
	);
	const router = useRouter();
	const path = usePathname();
	const size = pageSize ?? rows.length;
	const last = size ? Math.max(0, Math.ceil(rows.length / size) - 1) : 0;
	const page = Math.min(Math.max(0, (Number(pageText) || 1) - 1), last);
	const shown = pageSize ? rows.slice(page * size, page * size + size) : rows;
	const pick = (t: string) =>
		pageSize ? setMany({ tab: t === "All" ? null : t, page: null }) : setTab(t);
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">{title}</h1>
				</div>
				{cta}
			</div>
			<div className="kd-tools">
				{tabs.map((t) => (
					<button
						key={t}
						type="button"
						className="k-chip"
						aria-pressed={tab === t}
						onClick={() => pick(t)}
					>
						{t}
					</button>
				))}
				<input
					className="k-input"
					type="search"
					aria-label={find}
					placeholder={find}
					value={draft}
					onChange={(e) => change(e.target.value)}
				/>
				{extra}
			</div>
			{board ??
				(rows.length ? (
					<>
						<div className={`kt ${cls}`}>
							<div className="tr h">
								{heads.map((h, i) => (
									// biome-ignore lint/suspicious/noArrayIndexKey: the last head is empty
									<div key={i}>{h}</div>
								))}
							</div>
							{shown.map((r) => (
								// biome-ignore lint/a11y/useKeyWithClickEvents: the name button inside opens it for keyboards
								// biome-ignore lint/a11y/noStaticElementInteractions: see above
								<div
									key={r.key}
									className="tr"
									onClick={r.open}
									style={r.open ? { cursor: "pointer" } : undefined}
								>
									<div className="td first">
										{r.pic && (
											<span
												className="k-ph"
												style={{
													backgroundImage: `url('${r.pic}')`,
													backgroundSize: "cover",
													backgroundPosition: "center",
												}}
											/>
										)}
										{r.av && <span className="k-av">{r.av}</span>}
										<span>
											{r.open ? (
												<button
													type="button"
													className="kd-name"
													onClick={r.open}
												>
													{r.a}
												</button>
											) : (
												r.a
											)}
											<small>{r.a2}</small>
										</span>
									</div>
									{r.cells.map((c) => {
										const b = badgeOf(c);
										return (
											<div key={c.l} className="td" data-l={c.l}>
												<span>
													{b ? <span className={b}>{c.v}</span> : c.v}
													{c.s && <small>{c.s}</small>}
												</span>
											</div>
										);
									})}
									{/* biome-ignore lint/a11y/useKeyWithClickEvents: only stops the row click */}
									{/* biome-ignore lint/a11y/noStaticElementInteractions: see above */}
									<div className="acts" onClick={(e) => e.stopPropagation()}>
										{r.acts?.map((x) => (
											<button
												key={x.t}
												type="button"
												className={`k-link ${x.bad ? "bad" : ""}`}
												onClick={x.go}
											>
												{x.t}
											</button>
										))}
									</div>
									{r.open && (
										<span className="go">
											<CaretRight className="ic" size={20} />
										</span>
									)}
								</div>
							))}
						</div>
						{pageSize && (
							<div className="kd-pager">
								<span className="k-small">
									{rows.length > size &&
										`Showing ${page * size + 1} to ${Math.min(rows.length, (page + 1) * size)} of ${rows.length}`}
								</span>
								{last > 0 && (
									<div className="k-row">
										<button
											type="button"
											className="k-btn sec sm"
											disabled={page === 0}
											onClick={() => setPage(String(page))}
										>
											Back
										</button>
										<button
											type="button"
											className="k-btn sec sm"
											disabled={page === last}
											onClick={() => setPage(String(page + 2))}
										>
											Next
										</button>
									</div>
								)}
							</div>
						)}
					</>
				) : (
					<div className="k-empty">
						<h3 className="k-h3">{empty[0]}</h3>
						<p className="k-p">{empty[1]}</p>
						{filtered && (
							<button
								type="button"
								className="k-btn sec"
								onClick={() => router.replace(path as Route, { scroll: false })}
							>
								Show everything
							</button>
						)}
					</div>
				))}
		</div>
	);
}
