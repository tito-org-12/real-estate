"use client";
import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { photo } from "@/data/format";
import { store } from "@/data/store";
import { authClient } from "@/lib/auth-client";
import { client, problem } from "@/utils/orpc";

/* Sign in with an email and a 6-digit code (better-auth emailOTP, lib/auth-client.ts). New people
   give a name and phone after the code, so owners can be called back. While developing without
   RESEND_API_KEY, the code is printed in the API server's terminal. */
export function SignIn() {
	const router = useRouter();
	const next = useSearchParams().get("next") ?? "/";
	const [email, setEmail] = useState("");
	const [step, setStep] = useState<"email" | "code" | "profile">("email");
	const [code, setCode] = useState("");
	const [name, setName] = useState("");
	const [phone, setPhone] = useState("");
	const [err, setErr] = useState("");
	const [busy, setBusy] = useState(false);
	const done = () => {
		store.signIn();
		router.push(samePlace(next) as Route);
		store.say("You are signed in.");
	};
	const send = async () => {
		const e = email.trim().toLowerCase();
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setErr("Enter a full email address.");
		setErr("");
		setBusy(true);
		const r = await authClient.emailOtp.sendVerificationOtp({ email: e, type: "sign-in" });
		setBusy(false);
		if (r.error) return setErr(r.error.message || "We could not send the code. Try again.");
		setCode("");
		setStep("code");
	};
	const signIn = async () => {
		if (!/^\d{6}$/.test(code)) return setErr("Enter all 6 digits.");
		setErr("");
		setBusy(true);
		const r = await authClient.signIn.emailOtp({ email: email.trim().toLowerCase(), otp: code });
		if (r.error) {
			setBusy(false);
			return setErr(r.error.message || "This code is wrong or too old. Ask for a new one.");
		}
		const me = await client.me.get().catch(() => null);
		setBusy(false);
		if (me?.needsProfile) {
			setName(me.name);
			setPhone(me.phone ?? "");
			return setStep("profile");
		}
		done();
	};
	const saveProfile = async () => {
		if (name.trim().length < 2) return setErr("Write your name.");
		setErr("");
		setBusy(true);
		try {
			await client.me.update({ name: name.trim(), phone: phone.trim() });
			setBusy(false);
			done();
		} catch (e) {
			setBusy(false);
			setErr(problem(e));
		}
	};
	return (
		<div className="page">
			<div className="w-sign">
				<div>
					<div>
						{step === "profile" ? (
							<div>
								<h1 className="k-h1">About you</h1>
								<p className="k-p" style={{ margin: "8px 0 var(--title)" }}>
									Owners and buyers see your name. Your phone is shown only when you list a home and
									someone taps Show number.
								</p>
								<label>
									<span className="k-label">Your name</span>
									<input
										className="k-input"
										autoComplete="name"
										value={name}
										onChange={(e) => setName(e.target.value)}
									/>
								</label>
								<label style={{ display: "block", marginTop: 16 }}>
									<span className="k-label">Phone number</span>
									<input
										className="k-input"
										type="tel"
										autoComplete="tel"
										value={phone}
										onChange={(e) => setPhone(e.target.value)}
										onKeyDown={(e) => e.key === "Enter" && saveProfile()}
										placeholder="078 000 0000"
									/>
								</label>
								{err && (
									<span className="k-err" role="alert">
										{err}
									</span>
								)}
								<button
									type="button"
									className="k-btn big"
									style={{ width: "100%", marginTop: 16 }}
									disabled={busy}
									onClick={saveProfile}
								>
									Continue
								</button>
							</div>
						) : step === "code" ? (
							<div>
								<h1 className="k-h1">Enter your code</h1>
								<p className="k-p" style={{ margin: "8px 0 var(--title)" }}>
									{`We sent a 6-digit code to ${email.trim()}. It works for 5 minutes.`}
								</p>
								<label>
									<span className="k-label">Code</span>
									<input
										inputMode="numeric"
										autoComplete="one-time-code"
										maxLength={6}
										className="k-input w-code"
										value={code}
										aria-invalid={!!err}
										onChange={(e) => {
											setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
											setErr("");
										}}
										onKeyDown={(e) => e.key === "Enter" && signIn()}
									/>
								</label>
								{err && (
									<span className="k-err" role="alert">
										{err}
									</span>
								)}
								<button
									type="button"
									className="k-btn big"
									style={{ width: "100%", marginTop: 16 }}
									disabled={busy}
									onClick={signIn}
								>
									Sign in
								</button>
								<div
									className="k-row"
									style={{ marginTop: 16, justifyContent: "space-between" }}
								>
									<button
										type="button"
										className="k-link"
										disabled={busy}
										onClick={async () => {
											await send();
											store.say("We sent a new code.");
										}}
									>
										Send a new code
									</button>
									<button
										type="button"
										className="k-link"
										onClick={() => {
											setErr("");
											setStep("email");
										}}
									>
										Use a different email
									</button>
								</div>
							</div>
						) : (
							<div>
								<h1 className="k-h1" style={{ marginBottom: 24 }}>
									Sign in
								</h1>
								<label>
									<span className="k-label">Email</span>
									<input
										className="k-input"
										type="email"
										autoComplete="email"
										inputMode="email"
										value={email}
										aria-invalid={!!err}
										onChange={(e) => setEmail(e.target.value)}
										onKeyDown={(e) => e.key === "Enter" && send()}
										placeholder="you@example.com"
									/>
								</label>
								{err && (
									<span className="k-err" role="alert">
										{err}
									</span>
								)}
								<button
									type="button"
									className="k-btn big"
									style={{ width: "100%", marginTop: 16 }}
									disabled={busy}
									onClick={send}
								>
									Send code
								</button>
								<p className="k-small" style={{ marginTop: 16 }}>
									New here? This also creates your account.
								</p>
							</div>
						)}
					</div>
				</div>
				<div
					className="w-signpic"
					style={{ backgroundImage: `url('${photo("lounge")}')` }}
				/>
			</div>
		</div>
	);
}

/** only a path on this site; "//other.site" and "/\\other.site" would leave it */
function samePlace(next: string) {
	return /^\/(?![/\\])/.test(next) ? next : "/";
}
