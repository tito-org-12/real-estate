import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchPage } from "@/components/site/search-page";

export const metadata: Metadata = { title: "Search homes" };

export default function Page() {
	return (
		<Suspense>
			<SearchPage />
		</Suspense>
	);
}
