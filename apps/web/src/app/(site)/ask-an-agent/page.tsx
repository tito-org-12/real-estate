import type { Metadata } from "next";
import { Suspense } from "react";
import { AskAnAgent } from "@/components/site/pages/ask-an-agent";

export const metadata: Metadata = { title: "Ask an agent" };

export default function Page() {
	return (
		<Suspense>
			<AskAnAgent />
		</Suspense>
	);
}
