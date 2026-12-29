import type { Metadata } from "next";
import { Suspense } from "react";
import { BecomeAnAgent } from "@/components/site/pages/become-an-agent";

export const metadata: Metadata = { title: "Apply as an agent" };

export default function Page() {
	return (
		<Suspense>
			<BecomeAnAgent />
		</Suspense>
	);
}
