"use client";
import { Calendar, PaperPlaneTilt } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { dash } from "@/data/dash-store";
import { photo } from "@/data/format";
import { IMG } from "@/data/sample/dashboard";
import { useParam } from "@/lib/link-state";
import { useSmall } from "@/lib/use-screen";
import { useMine } from "../mine";

/* conversations; the open one is ?t= in the address. On a computer the first opens by itself. */
export function DashMessages() {
	const m = useMine();
	const small = useSmall();
	const [t, setT] = useParam("t");
	const [draft, setDraft] = useState("");
	const box = useRef<HTMLDivElement>(null);
	const picked = m.talks.find((x) => String(x.id) === t);
	const th = picked ?? (small ? undefined : m.talks[0]);
	const sent = th ? `${th.id}|${th.msgs.length}` : "";
	useEffect(() => {
		if (th) dash.readTalk(th.id);
	}, [th]);
	useEffect(() => {
		if (sent && box.current) box.current.scrollTop = box.current.scrollHeight;
	}, [sent]);
	if (!m.talks.length)
		return (
			<div>
				<div className="kd-head" style={{ marginBottom: 24 }}>
					<h1 className="k-h1">Messages</h1>
				</div>
				<div className="k-empty">
					<h3 className="k-h3">No messages yet</h3>
					<p className="k-p">Conversations about homes show here.</p>
				</div>
			</div>
		);
	const home = th ? m.s.listings.find((l) => l.title === th.about) : undefined;
	const send = () => {
		if (!th || !draft.trim()) return;
		dash.send(th.id, draft);
		setDraft("");
	};
	const quick = m.isBuyer
		? ["Is it still available?", "Can I visit this week?", "Thank you"]
		: [
				"Yes, it is available.",
				"When would you like to visit?",
				"I will call you today.",
			];
	return (
		<div>
			<div className="kd-head" style={{ marginBottom: 24 }}>
				<h1 className="k-h1">Messages</h1>
			</div>
			<div className={`kd-chat ${picked ? "conv" : ""}`}>
				<div className="kd-list">
					{m.talks.map((x) => {
						const last = x.msgs[x.msgs.length - 1];
						const un = x.unread === m.me.name;
						return (
							<button
								key={x.id}
								type="button"
								aria-current={th?.id === x.id ? "true" : undefined}
								onClick={() => setT(String(x.id))}
							>
								<span
									style={{
										display: "flex",
										justifyContent: "space-between",
										gap: 12,
									}}
								>
									<span className="t-strong">{m.other(x)}</span>
									<span className="k-small">{x.time}</span>
								</span>
								<span className="k-small" style={{ display: "block" }}>
									{x.about}
								</span>
								<span
									style={{
										display: "block",
										marginTop: 6,
										whiteSpace: "nowrap",
										overflow: "hidden",
										textOverflow: "ellipsis",
										font: un ? "var(--t-smallb)" : "var(--t-small)",
										color: un ? "var(--ink)" : "var(--mute)",
									}}
								>
									{last ? last[1] : "New conversation"}
								</span>
							</button>
						);
					})}
				</div>
				{th && (
					<div className="kd-conv">
						<div
							style={{
								padding: "16px var(--pad)",
								borderBottom: "1px solid var(--line)",
								display: "flex",
								gap: 12,
								alignItems: "center",
							}}
						>
							<button
								type="button"
								className="k-link kd-back"
								onClick={() => setT("")}
							>
								Back
							</button>
							<span
								className="k-ph"
								style={{
									width: 56,
									height: 42,
									backgroundImage: `url('${photo(IMG[home?.id ?? 0] ?? "modern")}')`,
									backgroundSize: "cover",
									backgroundPosition: "center",
								}}
							/>
							<div style={{ flex: 1, minWidth: 0 }}>
								<div className="t-title">{m.other(th)}</div>
								<div className="k-small">{th.about}</div>
							</div>
							{m.isBuyer && home?.status === "Live" && (
								<button
									type="button"
									className="k-btn sec sm"
									onClick={() =>
										dash.open({
											k: "book",
											id: 0,
											home: home.id,
											day: null,
											time: "",
										})
									}
								>
									<Calendar className="ic" size={20} />
									<span className="hide-s">Book a visit</span>
								</button>
							)}
						</div>
						<div className="kd-msgs" ref={box}>
							{th.msgs.map(([who, text], i) => (
								<div
									// biome-ignore lint/suspicious/noArrayIndexKey: messages are only added at the end
									key={i}
									className={`kd-msg ${who === m.me.name ? "me" : ""}`}
								>
									{text}
								</div>
							))}
						</div>
						<div className="kd-quick">
							{quick.map((q) => (
								<button key={q} type="button" onClick={() => setDraft(q)}>
									{q}
								</button>
							))}
						</div>
						<div style={{ padding: "12px 16px 16px", display: "flex", gap: 8 }}>
							<input
								className="k-input"
								aria-label="Write a message"
								placeholder="Write a message"
								value={draft}
								onChange={(e) => setDraft(e.target.value)}
								onKeyDown={(e) => e.key === "Enter" && send()}
							/>
							<button type="button" className="k-btn" onClick={send}>
								<PaperPlaneTilt className="ic" size={20} />
								Send
							</button>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
