"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { dash } from "@/data/dash-store";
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
	const waiting = r.agents.some((a) => a.status === "Waiting");
	const title = m.chosen
		? `${m.chosen.name} is your agent`
		: m.askOk.length
			? `${plural(m.askOk.length, "agent is", "agents are")} ready to help`
			: waiting
				? "Waiting for agents to reply"
				: "No agent could take this request";
	const sub = m.chosen
		? "Next, agree a time to visit your home."
		: m.askOk.length
			? "Message them, then choose one."
			: waiting
				? "They have 24 hours to answer."
				: "We are looking for another agent near you.";
	const about = r.home.split(",")[0];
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
						{r.agents.map((a) => {
							const ok = a.status === "Accepted" || a.status === "Your agent";
							return (
								<div
									key={a.name}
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
											{!m.chosen && (
												<button
													type="button"
													className="k-btn sec sm"
													onClick={() => dash.chooseAgent(r.ref, a.name)}
												>
													Choose this agent
												</button>
											)}
											<button
												type="button"
												className="k-btn sec sm"
												onClick={() =>
													router.push(
														`${HREF.messages}?t=${dash.talk(a.name, about)}` as typeof HREF.messages,
													)
												}
											>
												Message
											</button>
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
						{[
							["Request", r.ref],
							["Home", r.home],
							["Details", specs(r)],
							[
								r.deal === "Rent" ? "Expected rent" : "Expected price",
								priceOf({ ...r, price: r.amount }),
							],
							["Contact", r.contact],
							["Your note", r.note],
						].map(([k, v]) => (
							<div className="kd-kv" key={k}>
								<span>{k}</span>
								<span>{v}</span>
							</div>
						))}
					</div>
					<button
						type="button"
						className="k-link"
						style={{ marginTop: 16 }}
						onClick={() =>
							dash.confirm({
								t: "Cancel this request?",
								d: "We will tell the agents you no longer need them.",
								a: "Cancel request",
								bad: true,
								yes: () =>
									dash.act(
										{ requests: m.s.requests.filter((x) => x.ref !== r.ref) },
										"Request cancelled.",
									),
							})
						}
					>
						Cancel request
					</button>
				</section>
			</div>
		</div>
	);
}

/* the agent's side: requests from owners, accept or decline */
function OwnerRequests() {
	const m = useMine();
	const router = useRouter();
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">Owner requests</h1>
					<p className="k-p">You see the phone number after you accept.</p>
				</div>
			</div>
			<div className="kd-reqs">
				{m.inbox.map(({ r, a }) => {
					const ok = a.status === "Accepted" || a.status === "Your agent";
					const fresh = a.status === "Waiting";
					const status = fresh
						? ""
						: a.status === "Your agent"
							? "Chosen by owner"
							: a.status;
					return (
						<article key={r.ref} className="kd-req">
							<div
								className="k-row"
								style={{ justifyContent: "space-between" }}
							>
								<span className="k-small">{fresh ? r.left : ""}</span>
								<span className={tagOf(status)}>{status}</span>
							</div>
							<div>
								<h3 className="k-h3">{r.home}</h3>
								<div className="k-small" style={{ marginTop: 4 }}>
									For {r.deal.toLowerCase()}, {specs(r)}
								</div>
							</div>
							<div className="kd-price">
								{priceOf({ ...r, price: r.amount })}
							</div>
							<p className="k-p">{r.note}</p>
							<div>
								<div className="t-strong">{r.owner}</div>
								{ok && <div className="k-small">{r.contact}</div>}
							</div>
							{fresh && (
								<div className="k-row">
									<button
										type="button"
										className="k-btn sec sm"
										onClick={() =>
											dash.replyRequest(r.ref, m.me.name, "Accepted")
										}
									>
										Accept
									</button>
									<button
										type="button"
										className="k-btn quiet sm"
										onClick={() =>
											dash.replyRequest(r.ref, m.me.name, "Declined")
										}
									>
										Decline
									</button>
								</div>
							)}
							{ok && (
								<div className="k-row">
									<button
										type="button"
										className="k-btn sec sm"
										onClick={() =>
											dash.open({
												k: "edit",
												home: {
													id: 0,
													title: r.home.split(",")[0],
													deal: r.deal,
													type: r.type,
													district: r.district,
													sector: r.sector,
													beds: r.beds,
													size: r.size,
													price: r.amount,
												},
											})
										}
									>
										Add this home
									</button>
									<button
										type="button"
										className="k-btn sec sm"
										onClick={() =>
											router.push(
												`${HREF.messages}?t=${dash.talk(r.owner, r.home.split(",")[0])}` as typeof HREF.messages,
											)
										}
									>
										Message
									</button>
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
