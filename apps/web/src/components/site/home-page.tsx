"use client";
import type { Route } from "next";
import Link from "next/link";
import { HomeCard } from "@/components/im/home-card";
import { photo } from "@/data/format";
import { useGuides, useHomesById } from "@/data/hooks";
import { AREAS, HOMES, NEW_IDS, STAR_ID } from "@/data/sample/homes";
import { useStore } from "@/data/store";
import { searchHref } from "@/lib/link-state";
import { FindBar } from "./find-bar";

const areaHref = (q: string) =>
	searchHref({
		text: q,
		deal: HOMES.some((p) => p.place.endsWith(q) && p.deal === "Buy")
			? "Buy"
			: "Rent",
	}) as Route;

export function HomePage() {
	const fresh = useHomesById(NEW_IDS).data ?? [];
	const guides = (useGuides().data ?? []).slice(0, 3);
	const ownerSent = useStore((s) => s.ownerSent);
	return (
		<div className="page">
			<section className="p-top">
				<div
					className="p-sky"
					style={{ backgroundImage: `url('${photo("top")}')` }}
				/>
				<div className="w">
					<h1 className="t-hero">Discover Rwanda’s finest homes and land</h1>
					<FindBar />
					<Link href={`/homes/${STAR_ID}`} className="p-star">
						Valley House, Kimihurura
					</Link>
				</div>
			</section>

			<section className="w w-band p-new">
				<div className="w-head">
					<div>
						<h2 className="k-h2 big">New homes</h2>
					</div>
					<Link href="/search" className="k-link">
						See all homes
					</Link>
				</div>
				<div className="k-cards">
					{fresh.map((p, i) => (
						<HomeCard key={p.id} home={p} priority={i < 4} />
					))}
				</div>
			</section>

			<section className="w p-area">
				<div className="w-head">
					<div>
						<h2 className="k-h2 big">Look by area</h2>
					</div>
					<Link
						href={searchHref({}, { view: "map" }) as Route}
						className="k-link"
					>
						See the map
					</Link>
				</div>
				<div className="p-tiles">
					{AREAS.map(([t, pic]) => (
						<Link key={t} href={areaHref(t)} className="p-tile">
							<i style={{ backgroundImage: `url('${photo(pic)}')` }} />
							<b>{t}</b>
						</Link>
					))}
				</div>
			</section>

			<section className="w p-guides">
				<div className="w-head">
					<div>
						<h2 className="k-h2 big">Guides</h2>
					</div>
					<Link href="/guides" className="k-link">
						See all guides
					</Link>
				</div>
				<div className="w-three">
					{guides.map((g) => (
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
			</section>

			<section className="w p-band">
				<div className="p-sell">
					<div
						className="p-sell-pic"
						role="img"
						aria-label="House with a pool"
						style={{ backgroundImage: `url('${photo("modern")}')` }}
					/>
					<div className="p-sell-t">
						<h2 className="k-h2 big">Sell or rent out your home or land</h2>
						<div>
							<h3>List it yourself</h3>
							<p>Free. People write to you directly.</p>
							<Link href="/list-your-home" className="k-btn">
								List your home
							</Link>
						</div>
						<div>
							<h3>Ask an agent to do it</h3>
							<p>Free. Up to three agents answer within 24 hours.</p>
							<Link
								href={ownerSent ? "/ask-an-agent/request" : "/ask-an-agent"}
								className="k-btn"
							>
								{ownerSent ? "See my request" : "Ask an agent"}
							</Link>
						</div>
					</div>
				</div>
				<div className="p-work">
					<div>
						<h2 className="k-h2 big">Are you an agent?</h2>
						<p>Get requests from owners who need an agent.</p>
					</div>
					<Link href="/become-an-agent" className="k-btn">
						Apply as an agent
					</Link>
				</div>
			</section>
		</div>
	);
}
