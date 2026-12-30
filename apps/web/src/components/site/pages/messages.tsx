"use client";
import {
	CalendarBlank,
	CaretLeft,
	PaperPlaneRight,
} from "@phosphor-icons/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { photo } from "@/data/format";
import { when } from "@/data/from-api";
import { useAgent, useHome, useTalks, useThread } from "@/data/hooks";
import { store } from "@/data/store";
import { useParam } from "@/lib/link-state";
import { problem, queryClient } from "@/utils/orpc";
import { ReportPerson } from "@/components/im/report-person";
import { NeedUser } from "./need-user";

const QUICK = ["Is it still available?", "Can I visit this week?", "Thank you"];

function Chat() {
	const router = useRouter();
	const talks = useTalks().data ?? [];
	const [t, setT] = useParam("t");
	/** ?home=<id>: writing about a home for the first time; the first message starts the conversation */
	const [newHome, setNewHome] = useParam("home");
	/** ?agent=<slug>: writing to an agent from their profile */
	const [newAgent, setNewAgent] = useParam("agent");
	const agent = useAgent(newAgent).data?.agent;
	const starting = !!newHome || !!newAgent;
	const talk = talks.find((x) => x.id === t) ?? (starting ? undefined : talks[0]);
	const thread = useThread(talk?.id ?? "");
	const msgs = thread.data ?? [];
	const conv = !!t || starting;
	const [draft, setDraft] = useState("");
	const [sending, setSending] = useState(false);
	const box = useRef<HTMLDivElement>(null);
	const homeId = talk?.homeId ?? (newHome || null);
	const home = useHome(homeId ?? "").data ?? undefined;
	// loading the thread marks it read on the server (talk.thread); once it has loaded, the badge follows
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs when the thread loads, not on every list change
	useEffect(() => {
		if (!talk?.unread || !thread.isSuccess) return;
		void queryClient.invalidateQueries({ queryKey: ["talks-unread"] });
		void queryClient.invalidateQueries({ queryKey: ["talks"] });
	}, [talk?.id, thread.isSuccess]);
	const count = msgs.length;
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs when a message is added or the thread changes
	useEffect(() => {
		box.current?.scrollTo({ top: box.current.scrollHeight });
	}, [count, talk?.id]);
	if (!talk && !starting) {
		return (
			<div className="page">
				<div className="w" style={{ paddingTop: "var(--top)" }}>
					<h1 className="k-h1" style={{ marginBottom: "var(--title)" }}>
						Messages
					</h1>
					<div className="k-empty">
						<h2 className="k-h3">No messages yet</h2>
						<p className="k-p">Write to an owner from any home's page.</p>
					</div>
				</div>
			</div>
		);
	}
	const name = talk?.withName ?? agent?.name ?? home?.contact.name ?? "";
	const about = talk?.homeTitle ?? (agent ? agent.agency : (home?.title ?? ""));
	const send = async (text = draft) => {
		const body = text.trim();
		if (!body || sending) return;
		setSending(true);
		try {
			if (talk) await store.send(talk.id, body);
			else if (newHome) {
				const id = await store.startTalk(newHome, body);
				setNewHome("");
				setT(id);
			} else if (agent) {
				const id = await store.startAgentTalk(agent.userId, body);
				setNewAgent("");
				setT(id);
			}
			if (text === draft) setDraft("");
		} catch (e) {
			store.say(problem(e));
		}
		setSending(false);
	};
	return (
		<div className="page">
			<div className="w" style={{ paddingTop: "var(--top)" }}>
				<h1 className="k-h1" style={{ marginBottom: "var(--title)" }}>
					Messages
				</h1>
				<div className={`kd-chat ${conv ? "conv" : ""}`}>
					<div className="kd-list">
						{talks.map((x) => (
							<button
								key={x.id}
								type="button"
								aria-current={x.id === talk?.id ? "true" : undefined}
								onClick={() => {
									setNewHome("");
									setNewAgent("");
									setT(x.id);
								}}
							>
								<span
									style={{
										display: "flex",
										justifyContent: "space-between",
										gap: 12,
									}}
								>
									<span className="t-strong">{x.withName}</span>
									<span className="k-small">{when(x.lastMessageAt)}</span>
								</span>
								<span className="k-small" style={{ display: "block" }}>
									{x.homeTitle}
								</span>
								<span
									className={`w-last ${x.unread ? "new" : ""}`}
								>
									{x.preview}
								</span>
							</button>
						))}
					</div>
					<div className="kd-conv">
						<div className="w-convtop">
							<button
								type="button"
								className="kd-icon kd-back"
								aria-label="All messages"
								onClick={() => {
								setNewHome("");
								setT("");
							}}
							>
								<CaretLeft className="ic" size={20} />
							</button>
							{home && (
								<button
									type="button"
									className="k-pic"
									aria-label="See the home"
									onClick={() => router.push(`/homes/${home.id}` as Route)}
									style={{
										width: 64,
										height: 48,
										flex: "none",
										backgroundImage: `url('${photo(home.photos[0])}')`,
									}}
								/>
							)}
							<div style={{ flex: 1, minWidth: 0 }}>
								<div className="t-title">{name}</div>
								<div className="k-small">{about}</div>
							</div>
							{talk && <ReportPerson conversationId={talk.id} name={name} />}
							{home && (
								<button
									type="button"
									className="k-btn sec sm"
									onClick={() =>
										router.push(`/homes/${home.id}?open=visit` as Route)
									}
								>
									<CalendarBlank className="ic" size={18} />
									Book a visit
								</button>
							)}
						</div>
						<div className="kd-msgs" ref={box} aria-live="polite">
							{!msgs.length && (
								<p
									className="k-p"
									style={{ margin: "auto", textAlign: "center" }}
								>
									Write your first message below.
								</p>
							)}
							{msgs.map((m) => (
								<div key={m.id} className={`kd-msg ${m.mine ? "me" : ""}`}>
									{m.body}
								</div>
							))}
						</div>
						<div className="kd-quick">
							{QUICK.map((q) => (
								<button key={q} type="button" onClick={() => void send(q)}>
									{q}
								</button>
							))}
						</div>
						<div style={{ padding: "12px 16px", display: "flex", gap: 8 }}>
							<input
								value={draft}
								onChange={(e) => setDraft(e.target.value)}
								onKeyDown={(e) => e.key === "Enter" && void send()}
								aria-label="Message"
								placeholder="Write a message"
								className="k-input"
								style={{ flex: 1 }}
							/>
							<button type="button" className="k-btn" disabled={sending} onClick={() => void send()}>
								<PaperPlaneRight className="ic" size={18} />
								Send
							</button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

export function Messages() {
	return (
		<NeedUser>
			<Chat />
		</NeedUser>
	);
}
