"use client";
import type { Route } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/im/logo";
import { ThemeChoice } from "@/components/im/theme-choice";
import { AREAS, HOMES } from "@/data/sample/homes";
import { useStore } from "@/data/store";
import { searchHref } from "@/lib/link-state";
import { toTop } from "@/lib/use-screen";
import { KINDS, kindHref } from "./nav";

const areaHref = (q: string) =>
	searchHref({
		text: q,
		deal: HOMES.some((p) => p.place.endsWith(q) && p.deal === "Buy")
			? "Buy"
			: "Rent",
	}) as Route;

export function SiteFooter() {
	const user = useStore((s) => s.user);
	const ownerSent = useStore((s) => s.ownerSent);
	const cols: { head: string; links: [string, Route][] }[] = [
		{
			head: "Find",
			links: [
				...KINDS.map(
					([label, type]) => [label, kindHref(type)] as [string, Route],
				),
				["Cars", "/cars"],
				["Find an agent", "/agents"],
				["Saved homes", "/saved"],
			],
		},
		{
			head: "Sell or rent out",
			links: [
				["List your home", "/list-your-home"],
				ownerSent
					? ["My agent request", "/ask-an-agent/request"]
					: ["Ask an agent", "/ask-an-agent"],
				["What is a home worth?", "/value"],
				["Apply as an agent", "/become-an-agent"],
			],
		},
		{
			head: "Areas",
			links: AREAS.map(([q]) => [q, areaHref(q)] as [string, Route]),
		},
		{
			head: "Imitungo Market",
			links: [
				["How it works", "/help"],
				["Guides", "/guides"],
				["Messages", "/messages"],
				...(user ? [] : [["Sign in", "/sign-in"] as [string, Route]]),
			],
		},
	];
	return (
		<footer className="w-foot p-foot">
			<div className="w">
				<div className="p-foot-top">
					<div className="p-foot-me">
						<Link
							href="/"
							className="t-logo w-logo"
							aria-label="Imitungo Market, home page"
						>
							<LogoMark />
						</Link>
						<p>Homes and land for sale and to rent in Rwanda.</p>
						{/* a sample until the owner gives the real address */}
						<a href="mailto:hello@imitungomarket.com">
							hello@imitungomarket.com
						</a>
					</div>
					{cols.map((c) => (
						<nav key={c.head} aria-label={c.head}>
							<b>{c.head}</b>
							{c.links.map(([label, href]) => (
								<Link key={label} href={href} className="k-foot">
									{label}
								</Link>
							))}
						</nav>
					))}
				</div>
				<div className="p-foot-end">
					<span>
						© 2026 Imitungo Market, Kigali, Rwanda. Map borders: geoBoundaries,
						CC BY 4.0.
					</span>
					<ThemeChoice />
					<button type="button" onClick={toTop}>
						Back to top
					</button>
				</div>
			</div>
		</footer>
	);
}
