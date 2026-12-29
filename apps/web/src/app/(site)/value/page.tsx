import type { Metadata } from "next";
import { Suspense } from "react";
import { Value } from "@/components/site/pages/value";

export const metadata: Metadata = { title: "What is a home worth?" };

export default function Page() {
	return (
		<Suspense>
			<Value />
		</Suspense>
	);
}
