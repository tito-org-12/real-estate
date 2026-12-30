"use client";
/* An agency's invite link: say who invited the person, then join after sign-in. The link works once. */
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { store, useStore } from "@/data/store";
import { client, problem, queryClient } from "@/utils/orpc";

export function JoinAgency({ token }: { token: string }) {
	const router = useRouter();
	const user = useStore((s) => s.user);
	const [busy, setBusy] = useState(false);
	const invite = useQuery({
		queryKey: ["invite", token],
		retry: false,
		queryFn: () => client.agency.peek({ token }),
	});
	const join = async () => {
		if (!user) return router.push(`/sign-in?next=${encodeURIComponent(`/join/${token}`)}` as Route);
		setBusy(true);
		try {
			const r = await client.agency.join({ token });
			void queryClient.invalidateQueries({ queryKey: ["me"] });
			store.say(`You joined ${invite.data?.agency ?? "the agency"}.`);
			// someone who is not an approved agent yet applies next, so they can list homes
			router.push(r.agent ? "/dashboard" : "/become-an-agent");
		} catch (e) {
			store.say(problem(e));
			setBusy(false);
		}
	};
	return (
		<div className="page">
			<div className="w" style={{ paddingTop: "var(--top)", maxWidth: 640 }}>
				{invite.isPending ? null : invite.data ? (
					<>
						<h1 className="k-h1">Join {invite.data.agency}</h1>
						<p className="k-p" style={{ margin: "16px 0 24px" }}>
							{invite.data.from} invited you to work with {invite.data.agency} on Imitungo Market.
							{user ? "" : " Sign in with your email first; we come back here."}
						</p>
						<button type="button" className="k-btn" disabled={busy} onClick={join}>
							{user ? (busy ? "Joining..." : "Join the agency") : "Sign in to join"}
						</button>
					</>
				) : (
					<>
						<h1 className="k-h1">This invite does not work any more</h1>
						<p className="k-p" style={{ margin: "16px 0 24px" }}>
							An invite works for 7 days, once. Ask the agency to send you a new one.
						</p>
						<Link className="k-btn sec" href="/">
							Go to the home page
						</Link>
					</>
				)}
			</div>
		</div>
	);
}
