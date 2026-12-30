"use client";
/* Admin settings "Close the website for repairs": visitors see this notice instead of the page. Staff
   still see the website, and Sign in stays open so they can reach Admin. The API refuses everyone
   else too (packages/api/src/index.ts); this only explains it. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useMe } from "@/data/dash-data";
import { useSiteStatus } from "@/data/hooks";

export function ClosedGate({ children }: { children: ReactNode }) {
	const closed = useSiteStatus().data?.closed;
	const me = useMe().data;
	const path = usePathname();
	if (!closed || me?.staffRole || path.startsWith("/sign-in")) return <>{children}</>;
	return (
		<div className="page">
			<div className="w" style={{ paddingTop: "var(--top)" }}>
				<div className="k-empty">
					<h1 className="k-h3">Imitungo Market is closed for a short time</h1>
					<p className="k-p">We are making repairs. Please come back soon. Your homes and messages are safe.</p>
					<p className="k-p">Turi gukora imirimo mito. Mugaruke vuba. Amazu n'ubutumwa byanyu birinzwe.</p>
					<Link className="k-link" href="/sign-in">
						Staff sign in
					</Link>
				</div>
			</div>
		</div>
	);
}
