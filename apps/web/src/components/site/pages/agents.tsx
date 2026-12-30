"use client";
import {
	CaretRight,
	ChatCircleText,
	MagnifyingGlass,
	Phone,
	SealCheck,
} from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useState } from "react";
import { needSignIn } from "@/components/im/heart";
import { HomeCard } from "@/components/im/home-card";
import { initials } from "@/data/format";
import { useAgent, useAgents, useOwnerRequest } from "@/data/hooks";
import { store, useStore } from "@/data/store";
import type { Agent } from "@/data/types";
import { useParam } from "@/lib/link-state";

/** open (or start) the conversation with an agent */
function useWrite() {
	const router = useRouter();
	const user = useStore((s) => s.user);
	return (a: Agent, back: string) => () => {
		if (!user) return needSignIn((h) => router.push(h), back);
		router.push(`/messages?agent=${a.slug}` as Route);
	};
}

export function Agents() {
	const router = useRouter();
	const all = useAgents().data ?? [];
	const write = useWrite();
	const ownerSent = !!useOwnerRequest().data;
	const [q, setQ] = useParam("q");
	const [spec, setSpec] = useParam("spec");
	const [area, setArea] = useParam("area");
	const [text, setText] = useState(q);
	const w = q.trim().toLowerCase();
	const list = all.filter(
		(a) =>
			(!w ||
				`${a.name} ${a.agency} ${a.areas} ${a.city}`
					.toLowerCase()
					.includes(w)) &&
			(!spec || a.spec === spec || a.spec === "All kinds of homes") &&
			(!area || a.city === area || a.city === "Nationwide"),
	);
	const clear = () => {
		setText("");
		router.replace("/agents", { scroll: false });
	};
	return (
		<div className="page">
			<div className="w" style={{ paddingTop: "var(--top)" }}>
				<div className="w-head">
					<div>
						<h1 className="k-h1">Find an agent</h1>
					</div>
				</div>
				<div className="w-filter">
					<div className="w-where">
						<MagnifyingGlass className="ic" size={20} />
						<input
							className="k-input"
							aria-label="Search agents"
							placeholder="Name, agency or area"
							value={text}
							onChange={(e) => {
								setText(e.target.value);
								setQ(e.target.value);
							}}
						/>
					</div>
					<select
						className="k-input"
						aria-label="Works with"
						value={spec}
						onChange={(e) => setSpec(e.target.value)}
					>
						<option value="">All kinds of homes</option>
						{[...new Set(all.map((a) => a.spec))]
							.filter((v) => v !== "All kinds of homes")
							.map((v) => (
							<option key={v} value={v}>
								{v}
							</option>
						))}
					</select>
					<select
						className="k-input"
						aria-label="Area"
						value={area}
						onChange={(e) => setArea(e.target.value)}
					>
						<option value="">All areas</option>
						<option>Kigali</option>
						<option>Musanze</option>
						<option>Rubavu</option>
						{/* "Nationwide" agents show under every area */}
					</select>
				</div>
				{all.length > 0 && !list.length && (
					<div className="k-empty">
						<h2 className="k-h3">No agents match</h2>
						<p className="k-p">Try another name or area.</p>
						<button type="button" className="k-btn" onClick={clear}>
							Clear search
						</button>
					</div>
				)}
				<div className="w-agents">
					{list.map((a) => {
						const href = `/agents/${a.slug}` as Route;
						return (
							// biome-ignore lint/a11y/useKeyWithClickEvents: the name inside is the link for keyboards
							<article
								key={a.slug}
								className="k-panel"
								onClick={() => router.push(href)}
							>
								<Link
									className="w-who"
									href={href}
									onClick={(e) => e.stopPropagation()}
								>
									<span className="k-av big">{initials(a.name)}</span>
									<span>
										<b>{a.name}</b>
										<small>{a.agency}</small>
									</span>
									<CaretRight className="ic" size={18} />
								</Link>
								<p className="t-text">{`${a.spec} in ${a.city === "Nationwide" ? "all of Rwanda" : a.areas || a.city}`}</p>
								<div>
									<button
										type="button"
										className="k-btn sec sm"
										onClick={(e) => {
											e.stopPropagation();
											write(a, "/agents")();
										}}
									>
										Message
									</button>
								</div>
							</article>
						);
					})}
				</div>
				<div className="w-join" style={{ marginTop: "var(--title)" }}>
					<div>
						<h2 className="k-h2 big">
							Let an agent sell or rent out your home
						</h2>
					</div>
					<Link
						href={ownerSent ? "/ask-an-agent/request" : "/ask-an-agent"}
						className="k-btn sec"
					>
						{ownerSent ? "See my request" : "Ask an agent"}
					</Link>
				</div>
			</div>
		</div>
	);
}

export function AgentProfile({ slug }: { slug: string }) {
	const { data, isPending } = useAgent(slug);
	const write = useWrite();
	const [shown, setShown] = useState(false);
	if (isPending) return <div className="page" />;
	if (!data) notFound();
	const { agent: a, homes } = data;
	const send = write(a, `/agents/${slug}`);
	const rows: [string, string][] = [
		["Works with", a.spec],
		["Areas", a.areas],
		["Experience", a.years ? `${a.years} years` : "Not given"],
		["Speaks", a.langs],
	];
	return (
		<div className="page">
			<div className="w" style={{ paddingTop: 16 }}>
				<nav className="w-crumb" aria-label="Where you are">
					<Link className="k-crumb" href="/agents">
						Agents
					</Link>
					<CaretRight className="ic" size={14} />
					<span>{a.name}</span>
				</nav>
				<div className="w-profile" style={{ marginTop: 16 }}>
					<span className="k-av huge">{initials(a.name)}</span>
					<div style={{ flex: 1, minWidth: 220 }}>
						<h1 className="k-h1">{a.name}</h1>
						<p className="k-p">{a.agency}</p>
						<div className="k-ok">
							<SealCheck className="ic" size={16} weight="fill" />
							ID checked by Imitungo Market
						</div>
					</div>
					<div className="k-row">
						<button type="button" className="k-btn" onClick={send}>
							<ChatCircleText className="ic" size={20} />
							Send a message
						</button>
						<button
							type="button"
							className="k-btn sec"
							onClick={() => {
								if (shown) window.location.href = `tel:${a.phone.replace(/[^\d+]/g, "")}`;
								setShown(true);
							}}
						>
							<Phone className="ic" size={20} />
							{shown ? a.phone : "Show number"}
						</button>
					</div>
				</div>
				<div className="w-cols" style={{ marginTop: 0 }}>
					<section style={{ border: 0 }}>
						<h2 className="k-h2" style={{ marginBottom: 8 }}>
							About
						</h2>
						<p className="t-body w-read">{a.about}</p>
					</section>
					<section style={{ border: 0 }}>
						<div className="k-box">
							{rows.map(([k, v]) => (
								<div key={k} className="kd-kv">
									<span>{k}</span>
									<span>{v}</span>
								</div>
							))}
						</div>
					</section>
				</div>
				<div className="w-band w-head">
					<div>
						<h2 className="k-h2 big">
							{homes.length ? `Homes from ${a.name.split(" ")[0]}` : "Homes"}
						</h2>
					</div>
				</div>
				{!homes.length && (
					<div className="k-empty">
						<h3 className="k-h3">No homes at the moment</h3>
						<p className="k-p">
							Send a message to say what you are looking for.
						</p>
						<button type="button" className="k-btn sec" onClick={send}>
							Send a message
						</button>
					</div>
				)}
				<div className="k-cards">
					{homes.map((p) => (
						<HomeCard key={p.id} home={p} />
					))}
				</div>
			</div>
		</div>
	);
}
