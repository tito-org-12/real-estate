"use client";
import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { photo } from "@/data/format";
import { store } from "@/data/store";

/* Sign in with a phone number and a 6-digit code. Not real yet: any six digits work.
   At integration: better-auth phone OTP (lib/auth-client.ts). */
export function SignIn() {
	const router = useRouter();
	const next = useSearchParams().get("next") ?? "/";
	const [phone, setPhone] = useState("");
	const [sent, setSent] = useState(false);
	const [code, setCode] = useState("");
	const [err, setErr] = useState("");
	const [codeErr, setCodeErr] = useState("");
	const send = () => {
		if (phone.replace(/\D/g, "").length < 9)
			return setErr("Enter a full phone number.");
		setErr("");
		setCode("");
		setCodeErr("");
		setSent(true);
	};
	/* TODO(integration): the design signs in with a phone number and a 6-digit code. The backend has
	   email and password only (authClient.signIn.email / signUp.email in the old sign-in-form, see git).
	   Add better-auth's phoneNumber plugin, then call authClient.phoneNumber.sendOtp and .verify here. */
	const signIn = () => {
		if (!/^\d{6}$/.test(code)) return setCodeErr("Enter all 6 digits.");
		store.signIn();
		router.push(samePlace(next) as Route);
		store.say("You are signed in.");
	};
	return (
		<div className="page">
			<div className="w-sign">
				<div>
					<div>
						{sent ? (
							<div>
								<h1 className="k-h1">Enter your code</h1>
								<p className="k-p" style={{ margin: "8px 0 var(--title)" }}>
									{`We sent a 6-digit code to ${phone}. For this demo, type any six digits.`}
								</p>
								<label>
									<span className="k-label">Code</span>
									<input
										inputMode="numeric"
										autoComplete="one-time-code"
										maxLength={6}
										className="k-input w-code"
										value={code}
										aria-invalid={!!codeErr}
										onChange={(e) => {
											setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
											setCodeErr("");
										}}
										onKeyDown={(e) => e.key === "Enter" && signIn()}
									/>
								</label>
								{codeErr && (
									<span className="k-err" role="alert">
										{codeErr}
									</span>
								)}
								<button
									type="button"
									className="k-btn big"
									style={{ width: "100%", marginTop: 16 }}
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
										onClick={() => store.say("We sent a new code.")}
									>
										Send a new code
									</button>
									<button
										type="button"
										className="k-link"
										onClick={() => setSent(false)}
									>
										Use a different number
									</button>
								</div>
							</div>
						) : (
							<div>
								<h1 className="k-h1" style={{ marginBottom: 24 }}>
									Sign in
								</h1>
								<label>
									<span className="k-label">Phone number</span>
									<input
										className="k-input"
										type="tel"
										autoComplete="tel"
										value={phone}
										aria-invalid={!!err}
										onChange={(e) => setPhone(e.target.value)}
										onKeyDown={(e) => e.key === "Enter" && send()}
										placeholder="+250 788 000 000"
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
