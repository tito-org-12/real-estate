"use client";
/* Two-step sign-in for staff (Admin settings). While it is on, Admin opens only after this session gave
   a code from an authenticator app (Google Authenticator, Microsoft Authenticator, Authy...). The server
   checks it on every Admin call too; this screen only explains what to do. */
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useId, useState } from "react";
import { LogoMark } from "@/components/im/logo";
import { client, problem, queryClient } from "@/utils/orpc";

export function TwoStepGate({ children }: { children: ReactNode }) {
	const q = useQuery({ queryKey: ["two-step"], queryFn: () => client.twoStep.status(), staleTime: 60_000 });
	if (q.isPending) return <div className="kd" />;
	// if the status did not load, Admin opens: the server still refuses calls without the code
	if (!q.data?.required || q.data.checked) return <>{children}</>;
	return <TwoStep set={q.data.set} />;
}

function TwoStep({ set }: { set: boolean }) {
	const [key, setKey] = useState<{ secret: string; link: string } | null>(null);
	const [code, setCode] = useState("");
	const [err, setErr] = useState("");
	const [busy, setBusy] = useState(false);
	const box = useId();
	const start = async () => {
		setBusy(true);
		setErr("");
		try {
			setKey(await client.twoStep.start());
		} catch (e) {
			setErr(problem(e));
		}
		setBusy(false);
	};
	const verify = async () => {
		if (!/^\d{6}$/.test(code)) return setErr("Type the 6 numbers from your app.");
		setBusy(true);
		setErr("");
		try {
			await client.twoStep.verify({ code });
			// every Admin list loads again, now with the code given
			await queryClient.invalidateQueries();
		} catch (e) {
			setErr(problem(e));
			setCode("");
			setBusy(false);
		}
	};
	const needKey = !set && !key;
	return (
		<div className="page">
			<div className="w w-form" style={{ paddingTop: "var(--top)", maxWidth: 520 }}>
				<div style={{ marginBottom: 24 }}>
					<LogoMark />
				</div>
				<h1 className="k-h1">{set ? "Give your code" : "Set up two-step sign-in"}</h1>
				<p className="k-p" style={{ margin: "8px 0 24px" }}>
					{set
						? "Open your authenticator app and type the 6 numbers it shows for Imitungo Market."
						: "Admin asks staff for a code from an authenticator app, such as Google Authenticator or Microsoft Authenticator. You set it up once."}
				</p>
				{needKey ? (
					<button type="button" className="k-btn" disabled={busy} onClick={start}>
						{busy ? "One moment…" : "Start"}
					</button>
				) : (
					<>
						{key && (
							<div className="k-box" style={{ padding: "var(--pad)", marginBottom: 24 }}>
								<p className="k-p">
									1. In the app, add an account, choose <b>Enter a setup key</b>, and type this key:
								</p>
								<p className="t-strong" style={{ fontFamily: "monospace", fontSize: 18, margin: "12px 0", wordBreak: "break-all" }}>
									{key.secret}
								</p>
								<p className="k-small">
									On this phone? <a className="k-link" href={key.link}>Open it in the app</a>
								</p>
								<p className="k-p" style={{ marginTop: 16 }}>
									2. Type the 6 numbers the app shows.
								</p>
							</div>
						)}
						<label className="k-label" htmlFor={box}>
							Code
						</label>
						<input
							id={box}
							className="k-input"
							inputMode="numeric"
							autoComplete="one-time-code"
							maxLength={6}
							value={code}
							onChange={(e) => {
								setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
								setErr("");
							}}
							onKeyDown={(e) => e.key === "Enter" && void verify()}
						/>
						<button type="button" className="k-btn" style={{ marginTop: 16 }} disabled={busy} onClick={verify}>
							{busy ? "Checking…" : "Open Admin"}
						</button>
						{set && (
							<p className="k-small" style={{ marginTop: 16 }}>
								Lost your phone? Ask another admin to reset your two-step sign-in.
							</p>
						)}
					</>
				)}
				{err && (
					<span className="k-err" role="alert" style={{ display: "block", marginTop: 16 }}>
						{err}
					</span>
				)}
			</div>
		</div>
	);
}
