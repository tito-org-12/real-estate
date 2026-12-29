import type { Metadata } from "next";
import { Suspense } from "react";
import { Help } from "@/components/site/pages/help";

export const metadata: Metadata = { title: "Help" };

export default function Page() {
	return (
		<Suspense>
			<Help />
		</Suspense>
	);
}
