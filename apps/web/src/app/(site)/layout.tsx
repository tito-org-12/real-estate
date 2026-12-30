import { Suspense } from "react";
import { ClosedGate } from "@/components/im/closed";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

/* every website page: .site .pub turns on the website letters and parts */
export default function SiteLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<div className="site pub">
			<Suspense>
				<SiteHeader />
			</Suspense>
			<main>
				<ClosedGate>{children}</ClosedGate>
			</main>
			<SiteFooter />
		</div>
	);
}
