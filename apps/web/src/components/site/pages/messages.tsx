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
import { HOMES } from "@/data/sample/homes";
import { store, useStore } from "@/data/store";
import { useParam } from "@/lib/link-state";
import { NeedUser } from "./need-user";

const QUICK = ["Is it still available?", "Can I visit this week?", "Thank you"];

function Chat() {
	const router = useRouter();
	const threads = useStore((s) => s.threads);
	const unread = useStore((s) => s.unread);
	const [t, setT] = useParam("t");
	const thread = threads.find((x) => x.id === t) ?? threads[0];
	const conv = !!t;
	const [draft, setDraft] = useState("");
	const box = useRef<HTMLDivElement>(null);
	const home = thread && HOMES.find((p) => p.title === thread.prop);
	const fromRequest = thread?.id.startsWith("req-");
	// opening a thread marks it read; a new message scrolls into view
	useEffect(() => {
		if (thread && unread.includes(thread.id)) store.read(thread.id);
	}, [thread, unread]);
	const count = thread?.msgs.length ?? 0;
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs when a message is added or the thread changes
	useEffect(() => {
		box.current?.scrollTo({ top: box.current.scrollHeight });
	}, [count, thread?.id]);
	if (!thread) return null;
	const send = (text = draft) => {
		if (!text.trim()) return;
		store.send(thread.id, text);
		if (text === draft) setDraft("");
	};
	return (
		<div className="page">
			<div className="w" style={{ paddingTop: "var(--top)" }}>
				<h1 className="k-h1" style={{ marginBottom: "var(--title)" }}>
					Messages
				</h1>
				<div className={`kd-chat ${conv ? "conv" : ""}`}>
					<div className="kd-list">
						{threads.map((x) => (
							<button
								key={x.id}
								type="button"
								aria-current={x.id === thread.id ? "true" : undefined}
								onClick={() => setT(x.id)}
							>
								<span
									style={{
										display: "flex",
										justifyContent: "space-between",
										gap: 12,
									}}
								>
									<span className="t-strong">{x.name}</span>
									<span className="k-small">{x.time}</span>
								</span>
								<span className="k-small" style={{ display: "block" }}>
									{x.prop}
								</span>
								<span
									className={`w-last ${unread.includes(x.id) ? "new" : ""}`}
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
								onClick={() => setT("")}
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
							{fromRequest && !home && (
								<button
									type="button"
									className="k-link"
									onClick={() => router.push("/ask-an-agent/request")}
								>
									See the request
								</button>
							)}
							<div style={{ flex: 1, minWidth: 0 }}>
								<div className="t-title">{thread.name}</div>
								<div className="k-small">{thread.prop}</div>
							</div>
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
							{!thread.msgs.length && (
								<p
									className="k-p"
									style={{ margin: "auto", textAlign: "center" }}
								>
									Write your first message below.
								</p>
							)}
							{thread.msgs.map((m, i) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: messages only grow at the end
								<div key={i} className={`kd-msg ${m.mine ? "me" : ""}`}>
									{m.text}
								</div>
							))}
						</div>
						<div className="kd-quick">
							{QUICK.map((q) => (
								<button key={q} type="button" onClick={() => send(q)}>
									{q}
								</button>
							))}
						</div>
						<div style={{ padding: "12px 16px", display: "flex", gap: 8 }}>
							<input
								value={draft}
								onChange={(e) => setDraft(e.target.value)}
								onKeyDown={(e) => e.key === "Enter" && send()}
								aria-label="Message"
								placeholder="Write a message"
								className="k-input"
								style={{ flex: 1 }}
							/>
							<button type="button" className="k-btn" onClick={() => send()}>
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
