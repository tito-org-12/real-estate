"use client";
import { Calendar, PaperPlaneTilt } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { ReportPerson } from "@/components/im/report-person";
import { dash } from "@/data/dash-store";
import { photo } from "@/data/format";
import { useThread } from "@/data/hooks";
import { store } from "@/data/store";
import { problem, queryClient } from "@/utils/orpc";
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
	const [sending, setSending] = useState(false);
	const picked = m.talks.find((x) => x.id === t);
	const th = picked ?? (small ? undefined : m.talks[0]);
	const thread = useThread(th?.id ?? "");
	const msgs = thread.data ?? [];
	const sent = th ? `${th.id}|${msgs.length}` : "";
	// loading the thread marks it read on the server; once it has loaded, the badges follow
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs when the thread loads, not on every list change
	useEffect(() => {
		if (!th?.unread || !thread.isSuccess) return;
		void queryClient.invalidateQueries({ queryKey: ["talks-unread"] });
		void queryClient.invalidateQueries({ queryKey: ["talks"] });
	}, [th?.id, thread.isSuccess]);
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
	const home = th?.homeId ? m.home(th.homeId) : undefined;
	const send = async () => {
		const body = draft.trim();
		if (!th || !body || sending) return;
		setSending(true);
		try {
			await store.send(th.id, body);
			setDraft("");
		} catch (e) {
			store.say(problem(e));
		} finally {
			setSending(false);
		}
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
						const un = x.unread;
						return (
							<button
								key={x.id}
								type="button"
								aria-current={th?.id === x.id ? "true" : undefined}
								onClick={() => setT(x.id)}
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
									{x.preview || "New conversation"}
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
									backgroundImage: home?.cover ? `url('${photo(home.cover, 200)}')` : undefined,
									backgroundSize: "cover",
									backgroundPosition: "center",
								}}
							/>
							<div style={{ flex: 1, minWidth: 0 }}>
								<div className="t-title">{m.other(th)}</div>
								<div className="k-small">{th.about}</div>
							</div>
							<ReportPerson conversationId={th.id} name={m.other(th)} />
							{m.isBuyer && home?.status === "Live" && (
								<button
									type="button"
									className="k-btn sec sm"
									onClick={() =>
										dash.open({
											k: "book",
											id: "",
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
							{msgs.map((x) => (
								<div key={x.id} className={`kd-msg ${x.mine ? "me" : ""}`}>
									{x.body}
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
							<button type="button" className="k-btn" disabled={sending} onClick={send}>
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
