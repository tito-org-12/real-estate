import type { Metadata } from "next";
import { Suspense } from "react";
import { Agents } from "@/components/site/pages/agents";

export const metadata: Metadata = { title: "Find an agent" };

export default function Page() {
	return (
		<Suspense>
			<Agents />
		</Suspense>
	);
}
