"use client";
import { CaretRight } from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { photo } from "@/data/format";
import { useGuide, useGuides } from "@/data/hooks";
import type { Guide } from "@/data/types";
import { searchHref, useParam } from "@/lib/link-state";

function Posts({ list }: { list: Guide[] }) {
	return (
		<div className="w-three">
			{list.map((g) => (
				<Link
					key={g.slug}
					href={`/guides/${g.slug}` as Route}
					className="w-post"
				>
					<span
						className="k-pic"
						style={{ backgroundImage: `url('${photo(g.pic)}')` }}
					/>
					<b>{g.title}</b>
				</Link>
			))}
		</div>
	);
}

const GUIDE_KINDS = ["All", "Buying", "Renting", "Selling"] as const;

export function Guides({ initial }: { initial?: Guide[] }) {
	const all = useGuides(initial).data ?? [];
	const [kind, setKind] = useParam("kind", "All");
	return (
		<div className="page">
			<div className="w" style={{ paddingTop: "var(--top)" }}>
				<div className="w-head">
					<div>
						<h1 className="k-h1">Guides</h1>
					</div>
					<div className="k-row" style={{ gap: 8 }}>
						{GUIDE_KINDS.map((c) => (
							<button
								key={c}
								type="button"
								className={`k-chip ${kind === c ? "on" : ""}`}
								aria-pressed={kind === c}
								onClick={() => setKind(c)}
							>
								{c}
							</button>
						))}
					</div>
				</div>
				<Posts list={all.filter((g) => kind === "All" || g.cat === kind)} />
			</div>
		</div>
	);
}

const ACT: Record<Guide["to"], Route> = {
	"search-buy": searchHref({ deal: "Buy" }) as Route,
	"search-rent": searchHref({ deal: "Rent" }) as Route,
	"list-your-home": "/list-your-home" as Route,
};

export function GuidePage({ slug, initial }: { slug: string; initial?: Guide }) {
	const { data: g, isPending } = useGuide(slug, initial);
	const all = useGuides().data ?? [];
	if (isPending) return <div className="page" />;
	if (!g) notFound();
	return (
		<div className="page">
			<div className="w w-article">
				<nav className="w-crumb" aria-label="Where you are">
					<Link className="k-crumb" href="/guides">
						Guides
					</Link>
					<CaretRight className="ic" size={14} />
					<span>{g.cat}</span>
				</nav>
				<h1 className="k-h1" style={{ margin: "16px 0 0" }}>
					{g.title}
				</h1>
				<div
					className="k-pic"
					style={{
						aspectRatio: "16/9",
						margin: "var(--title) 0",
						backgroundImage: `url('${photo(g.pic)}')`,
					}}
				/>
				<p className="t-body" style={{ fontWeight: 500 }}>
					{g.excerpt}
				</p>
				{g.parts.map((p) => (
					<section key={p.h}>
						<h2 className="k-h2">{p.h}</h2>
						<p className="t-body">{p.t}</p>
					</section>
				))}
				<div style={{ marginTop: 32 }}>
					<Link href={ACT[g.to]} className="k-btn big">
						{g.cta}
					</Link>
				</div>
			</div>
			<section className="w w-band">
				<div className="w-head">
					<div>
						<h2 className="k-h2 big">More guides</h2>
					</div>
				</div>
				<Posts list={all.filter((x) => x.slug !== g.slug).slice(0, 3)} />
			</section>
		</div>
	);
}
