import type { Metadata } from "next";
import { Suspense } from "react";
import { Guides } from "@/components/site/pages/guides";

export const metadata: Metadata = { title: "Guides" };

export default function Page() {
	return (
		<Suspense>
			<Guides />
		</Suspense>
	);
}
