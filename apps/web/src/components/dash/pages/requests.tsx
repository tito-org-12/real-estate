"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ownerRows } from "@/components/site/pages/ask-an-agent";
import { dash } from "@/data/dash-store";
import { useSite } from "@/data/hooks";
import { store } from "@/data/store";
import { useParam } from "@/lib/link-state";
import {
	dayName,
	HREF,
	ini,
	plural,
	priceOf,
	specs,
	tagOf,
	useMine,
} from "../mine";

export function Requests() {
	const m = useMine();
	return m.isAgent ? <OwnerRequests /> : <AgentRequests />;
}

/* the owner's side: who answered, and choosing one agent */
function AgentRequests() {
	const m = useMine();
	const site = useSite();
	const router = useRouter();
	const r = m.ask;
	if (!r)
		return (
			<div>
				<div className="kd-head">
					<div>
						<h1 className="k-h1">Agent requests</h1>
					</div>
					<Link className="k-btn" href="/ask-an-agent">
						Ask an agent
					</Link>
				</div>
			</div>
		);
	const waiting = r.answers.some((a) => a.status === "Waiting");
	const title = m.chosen
		? `${m.chosen.name} is your agent`
		: m.askOk.length
			? `${plural(m.askOk.length, "agent is", "agents are")} ready to help`
			: waiting
				? "Waiting for agents to reply"
				: "No agent could take this request yet";
	const sub = m.chosen
		? "Next, agree a time to visit your home."
		: m.askOk.length
			? "Message them, then choose one."
			: waiting
				? `They have ${site.replyHours} hours to answer.`
				: "Our team is asking other agents near you.";
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">{title}</h1>
					<p className="k-p">{sub}</p>
				</div>
			</div>
			<div className="kd-two">
				<section>
					<h2 className="k-h2 kd-sech">Your agents</h2>
					<div className="k-box">
						{r.answers.map((a) => {
							const ok = a.status === "Accepted" || a.status === "Your agent";
							return (
								<div
									key={a.id}
									style={{
										padding: "var(--pad)",
										borderBottom: "1px solid var(--line)",
									}}
								>
									<div className="k-row" style={{ gap: 16 }}>
										<span className="k-av">{ini(a.name)}</span>
										<div style={{ flex: 1, minWidth: 150 }}>
											<div className="t-title">{a.name}</div>
											<div className="k-small">{a.agency}</div>
										</div>
										<span className={tagOf(a.status)}>{a.status}</span>
									</div>
									{ok && (
										<div className="k-row" style={{ marginTop: 16 }}>
											{!m.chosen && r.open && (
												<button
													type="button"
													className="k-btn sec sm"
													onClick={() => void store.chooseAgent(r.id, a.id, a.name)}
												>
													Choose this agent
												</button>
											)}
											{a.conversationId && (
												<button
													type="button"
													className="k-btn sec sm"
													onClick={() =>
														router.push(`${HREF.messages}?t=${a.conversationId}` as typeof HREF.messages)
													}
												>
													Message
												</button>
											)}
										</div>
									)}
								</div>
							);
						})}
					</div>
				</section>
				<section>
					<h2 className="k-h2 kd-sech">What you sent</h2>
					<div className="k-box">
						<div className="kd-kv">
							<span>Request</span>
							<span>{r.ref}</span>
						</div>
						{ownerRows(r).map(([k, v]) => (
							<div className="kd-kv" key={k}>
								<span>{k}</span>
								<span>{v}</span>
							</div>
						))}
					</div>
					{r.open && (
						<button
							type="button"
							className="k-link"
							style={{ marginTop: 16 }}
							onClick={() =>
								dash.confirm({
									t: "Cancel this request?",
									d: "The agents see that you no longer need them.",
									a: "Cancel request",
									bad: true,
									yes: async () => {
										dash.closeAsk();
										if (await store.cancelOwnerRequest(r.id)) store.say("Request cancelled.");
									},
								})
							}
						>
							Cancel request
						</button>
					)}
				</section>
			</div>
		</div>
	);
}

const TYPE_WORD: Record<string, string> = {
	house: "House",
	apartment: "Apartment",
	land: "Land",
	commercial: "Commercial",
};
const ASK_WORD: Record<string, string> = {
	waiting: "",
	no_reply: "Late",
	accepted: "Accepted",
	declined: "Declined",
	chosen: "Chosen by owner",
	not_chosen: "Not chosen",
};

/* the agent's side: requests from owners, accept or decline */
function OwnerRequests() {
	const m = useMine();
	const router = useRouter();
	const [busy, setBusy] = useState("");
	const answer = async (id: string, accept: boolean) => {
		setBusy(id);
		const c = await dash.answerRequest(id, accept);
		setBusy("");
		if (c) router.push(`${HREF.messages}?t=${c}` as typeof HREF.messages);
	};
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">Owner requests</h1>
					<p className="k-p">You see the phone number after you accept.</p>
				</div>
			</div>
			{!m.inbox.length && (
				<div className="k-empty">
					<h3 className="k-h3">No requests yet</h3>
					<p className="k-p">Owners near you who want an agent can ask you from Ask an agent.</p>
				</div>
			)}
			<div className="kd-reqs">
				{m.inbox.map((r) => {
					const ok = r.mine === "accepted" || r.mine === "chosen";
					const fresh = r.status === "open" && (r.mine === "waiting" || r.mine === "no_reply");
					const status = r.status === "cancelled" ? "Cancelled" : (ASK_WORD[r.mine] ?? "");
					const left = Math.round((new Date(r.replyBy).getTime() - Date.now()) / 3600e3);
					const specs = [
						TYPE_WORD[r.type],
						r.beds && (r.type === "house" || r.type === "apartment") ? `${r.beds} bedrooms` : "",
						r.size ? `${r.size} m²` : "",
					]
						.filter(Boolean)
						.join(", ");
					const contact =
						r.contactBy === "email" ? r.contactEmail : `${r.contactPhone}, ${r.contactBy === "call" ? "call" : "WhatsApp"}`;
					return (
						<article key={r.id} className="kd-req">
							<div className="k-row" style={{ justifyContent: "space-between" }}>
								<span className="k-small">
									{fresh ? (left > 0 ? `${left} hours left to answer` : "The time to answer has passed") : r.ref}
								</span>
								<span className={tagOf(status)}>{status}</span>
							</div>
							<div>
								<h3 className="k-h3">
									{r.sector}, {r.district}
								</h3>
								<div className="k-small" style={{ marginTop: 4 }}>
									For {r.deal === "rent" ? "rent" : "sale"}, {specs}
									{r.livesAbroad ? ", the owner lives abroad" : ""}
								</div>
							</div>
							<div className="kd-price">
								{r.price ? priceOf({ price: r.price, deal: r.deal === "rent" ? "Rent" : "Sale" }) : "Price not decided"}
							</div>
							{r.note && <p className="k-p">{r.note}</p>}
							<div>
								<div className="t-strong">{r.contactName}</div>
								{ok && <div className="k-small">{contact}</div>}
								{ok && r.upi && <div className="k-small">Parcel number {r.upi}</div>}
							</div>
							{fresh && (
								<div className="k-row">
									<button
										type="button"
										className="k-btn sec sm"
										disabled={busy === r.id}
										onClick={() => void answer(r.id, true)}
									>
										Accept
									</button>
									<button
										type="button"
										className="k-btn quiet sm"
										disabled={busy === r.id}
										onClick={() => void answer(r.id, false)}
									>
										Decline
									</button>
								</div>
							)}
							{ok && (
								<div className="k-row">
									<Link className="k-btn sec sm" href="/list-your-home">
										Add this home
									</Link>
									{r.conversationId && (
										<button
											type="button"
											className="k-btn sec sm"
											onClick={() =>
												router.push(`${HREF.messages}?t=${r.conversationId}` as typeof HREF.messages)
											}
										>
											Message
										</button>
									)}
								</div>
							)}
						</article>
					);
				})}
			</div>
		</div>
	);
}

const V_TABS = {
	"Coming up": (x: { day: number; status: string }) =>
		x.day >= 0 && x.status !== "Cancelled",
	Past: (x: { day: number }) => x.day < 0,
	Cancelled: (x: { status: string }) => x.status === "Cancelled",
} as const;

export function Visits() {
	const m = useMine();
	const [tab, setTab] = useParam("tab", "Coming up");
	const t = (tab in V_TABS ? tab : "Coming up") as keyof typeof V_TABS;
	const shown = m.visits.filter(V_TABS[t]);
	const days = [...new Set(shown.map((x) => x.day))];
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">Visits</h1>
				</div>
			</div>
			<div className="kd-tools">
				{Object.keys(V_TABS).map((k) => (
					<button
						key={k}
						type="button"
						className="k-chip"
						aria-pressed={t === k}
						onClick={() => setTab(k)}
					>
						{k}
					</button>
				))}
			</div>
			{days.map((n) => (
				<section key={n} className="kd-day">
					<h2 className="k-h2 kd-sech">{dayName(n).d}</h2>
					<div className="k-box">
						{shown
							.filter((x) => x.day === n)
							.map((x) => {
								const h = m.home(x.home);
								const move = () =>
									dash.open({
										k: "book",
										id: x.id,
										home: x.home,
										day: x.day,
										time: x.time,
									});
								const cancel = () =>
									dash.confirm({
										t: "Cancel this visit?",
										d: `We will tell ${m.isBuyer ? x.host : x.buyer} straight away.`,
										a: "Cancel visit",
										bad: true,
										yes: () =>
											dash.setVisit(
												x.id,
												{ status: "Cancelled" },
												"Visit cancelled.",
											),
									});
								return (
									<div key={x.id} className="kd-visit">
										<div className="kd-time">{x.time}</div>
										<div style={{ minWidth: 0 }}>
											<div className="t-title">{h?.title}</div>
											<div className="k-small">
												{h?.sector}, {h?.district}
											</div>
											<div className="k-small">
												{m.isBuyer
													? `With ${x.host}`
													: `With ${x.buyer}${m.isAgency ? `, Agent: ${x.host}` : ""}`}
											</div>
										</div>
										<div className="vs">
											<span className={tagOf(x.status)}>{x.status}</span>
										</div>
										<div className="va k-row">
											{t === "Coming up" && (
												<>
													{!m.isBuyer && x.status === "Requested" && (
														<button
															type="button"
															className="k-btn sec sm"
															onClick={() =>
																dash.setVisit(
																	x.id,
																	{ status: "Confirmed" },
																	`Visit confirmed. We told ${x.buyer}.`,
																)
															}
														>
															Confirm
														</button>
													)}
													<button
														type="button"
														className="k-link"
														onClick={move}
													>
														Change time
													</button>
													<button
														type="button"
														className="k-link"
														onClick={cancel}
													>
														Cancel
													</button>
												</>
											)}
										</div>
									</div>
								);
							})}
					</div>
				</section>
			))}
			{!shown.length && (
				<div className="k-empty">
					<h3 className="k-h3">No visits here</h3>
					<p className="k-p">Visits people ask for show here.</p>
				</div>
			)}
		</div>
	);
}
