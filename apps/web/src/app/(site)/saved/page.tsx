import type { Metadata } from "next";
import { Suspense } from "react";
import { Saved } from "@/components/site/pages/saved";

export const metadata: Metadata = { title: "Saved homes" };

export default function Page() {
	return (
		<Suspense>
			<Saved />
		</Suspense>
	);
}
