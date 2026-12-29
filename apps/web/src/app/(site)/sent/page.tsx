import type { Metadata } from "next";
import { Suspense } from "react";
import { Sent } from "@/components/site/pages/sent";

export const metadata: Metadata = { title: "Sent" };

export default function Page() {
	return (
		<Suspense>
			<Sent />
		</Suspense>
	);
}
