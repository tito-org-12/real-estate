/* Sending one email. Resend in production; while developing without a key, the email is printed in the
   server's terminal (so sign-in codes can be read there). */

export type Mail = {
	to: string;
	subject: string;
	text: string;
	/** the same key is sent once by Resend, even if we ask twice */
	key?: string;
};

const FROM = process.env.MAIL_FROM || "Imitungo Market <hello@imitungomarket.com>";

export async function sendMail(m: Mail): Promise<void> {
	const apiKey = process.env.RESEND_API_KEY;
	if (!apiKey) {
		if (process.env.NODE_ENV === "production")
			throw new Error("RESEND_API_KEY is missing");
		console.log(
			`\n[mail] to ${m.to}\n[mail] ${m.subject}\n${m.text}\n[mail] end\n`,
		);
		return;
	}
	const res = await fetch("https://api.resend.com/emails", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${apiKey}`,
			"Content-Type": "application/json",
			...(m.key ? { "Idempotency-Key": m.key } : {}),
		},
		body: JSON.stringify({
			from: FROM,
			to: [m.to],
			subject: m.subject,
			text: m.text,
		}),
		signal: AbortSignal.timeout(10_000),
	});
	if (!res.ok) {
		const body = await res.text().catch(() => "");
		throw new Error(`Resend answered ${res.status}: ${body.slice(0, 300)}`);
	}
}
