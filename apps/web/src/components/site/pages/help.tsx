"use client";
import { CaretDown, MagnifyingGlass } from "@phosphor-icons/react";
import { useState } from "react";
import { useFaq } from "@/data/hooks";
import { HOW } from "@/data/sample/help";
import { useParam } from "@/lib/link-state";

export function Help() {
	const faq = useFaq().data ?? [];
	const [q, setQ] = useState("");
	const [how, setHow] = useParam("how", "Buy");
	const [open, setOpen] = useState("");
	const w = q.trim().toLowerCase();
	const ans = faq.filter(
		(x) => !w || `${x.q} ${x.a}`.toLowerCase().includes(w),
	);
	const few = !!w && ans.length < 4;
	const cats = [...new Set(ans.map((x) => x.cat))];
	return (
		<div className="page">
			<div className="w" style={{ paddingTop: "var(--top)" }}>
				<div className="w-head">
					<div>
						<h1 className="k-h1">Help</h1>
					</div>
				</div>
				<div className="w-where" style={{ maxWidth: 560 }}>
					<MagnifyingGlass className="ic" size={20} />
					<input
						className="k-input"
						type="search"
						aria-label="Search the answers"
						placeholder="visit, price, land title"
						value={q}
						onChange={(e) => setQ(e.target.value)}
					/>
				</div>
				{!w && (
					<section className="w-band">
						<div className="w-head">
							<h2 className="k-h2 big">How Imitungo Market works</h2>
							<div className="k-row" style={{ gap: 8 }}>
								{Object.keys(HOW).map((k) => (
									<button
										key={k}
										type="button"
										className={`k-chip ${how === k ? "on" : ""}`}
										aria-pressed={how === k}
										onClick={() => setHow(k)}
									>
										{k}
									</button>
								))}
							</div>
						</div>
						<ol className="w-steps">
							{(HOW[how] ?? HOW.Buy).map(([t, d]) => (
								<li key={t}>
									<b>{t}</b>
									<p>{d}</p>
								</li>
							))}
						</ol>
					</section>
				)}
				{cats.map((c) => (
					<section key={c} className="w-ask w-band">
						<h2 className="k-h2 big">{c}</h2>
						<div>
							{ans
								.filter((x) => x.cat === c)
								.map((x) => {
									const on = open === x.q || few;
									return (
										<div key={x.q} className={`w-more ${on ? "open" : ""}`}>
											<button
												type="button"
												aria-expanded={on}
												onClick={() => setOpen(on ? "" : x.q)}
											>
												{x.q}
												<CaretDown className="ic" size={18} />
											</button>
											{on && <p>{x.a}</p>}
										</div>
									);
								})}
						</div>
					</section>
				))}
				{faq.length > 0 && !ans.length && (
					<div className="k-empty" style={{ marginTop: 32 }}>
						<h2 className="k-h3">No answer for that yet</h2>
						<p className="k-p">Try one word, such as visit or price.</p>
						<button
							type="button"
							className="k-btn sec"
							onClick={() => setQ("")}
						>
							See all answers
						</button>
					</div>
				)}
				<p className="t-text w-band">
					Still need help? Write to hello@imitungomarket.com.
				</p>
			</div>
		</div>
	);
}
