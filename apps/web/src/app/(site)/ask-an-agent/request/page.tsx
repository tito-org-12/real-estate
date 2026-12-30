import type { Metadata } from "next";
import { Suspense } from "react";
import { MyAgentRequest } from "@/components/site/pages/ask-an-agent";

export const metadata: Metadata = { title: "My agent request" };

export default function Page() {
	return (
		<Suspense>
			<MyAgentRequest />
		</Suspense>
	);
}
