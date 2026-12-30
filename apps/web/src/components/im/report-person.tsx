"use client";
/* "Report" in a conversation: tells Imitungo Market's team about the other person. They are not told
   who sent it. */
import { Flag } from "@phosphor-icons/react";
import { useState } from "react";
import { store } from "@/data/store";
import { client, problem } from "@/utils/orpc";
import { Dialog } from "./dialog";

const WHY = [
	["money_first", "They asked for money before a visit"],
	["rude", "They were rude or threatening"],
	["spam", "Spam or advertising"],
	["other", "Something else"],
] as const;

export function ReportPerson({ conversationId, name }: { conversationId: string; name: string }) {
	const [open, setOpen] = useState(false);
	const [why, setWhy] = useState<(typeof WHY)[number][0] | "">("");
	const [text, setText] = useState("");
	const [err, setErr] = useState("");
	const [busy, setBusy] = useState(false);
	const close = () => {
		setOpen(false);
		setWhy("");
		setText("");
		setErr("");
		setBusy(false);
	};
	const send = async () => {
		if (!why) return setErr("Choose what is wrong.");
		setBusy(true);
		try {
			await client.reports.person({ conversationId, reason: why, details: text });
			close();
			store.say("Thank you. Our team will look at it.");
		} catch (e) {
			setErr(problem(e));
			setBusy(false);
		}
	};
	return (
		<>
			<button type="button" className="k-btn quiet sm" aria-label={`Report ${name}`} onClick={() => setOpen(true)}>
				<Flag className="ic" size={18} />
				<span className="hide-s">Report</span>
			</button>
			{open && (
				<Dialog title={`What is wrong with ${name}?`} label="Report this person" onClose={close} width={520}>
					<div className="w-stack">
						<div className="k-box">
							{WHY.map(([k, t]) => (
								<label key={k} className="kd-pick">
									<input
										type="radio"
										name="why-person"
										className="k-check round"
										checked={why === k}
										onChange={() => {
											setWhy(k);
											setErr("");
										}}
									/>
									<span>{t}</span>
								</label>
							))}
						</div>
						<label>
							<span className="k-label">Tell us more (optional)</span>
							<textarea className="k-input" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
						</label>
						{err && (
							<span className="k-err" role="alert" style={{ margin: 0 }}>
								{err}
							</span>
						)}
						<p className="k-small">They are not told who sent the report.</p>
						<button type="button" className="k-btn" disabled={busy} onClick={send}>
							{busy ? "Sending…" : "Send report"}
						</button>
					</div>
				</Dialog>
			)}
		</>
	);
}
