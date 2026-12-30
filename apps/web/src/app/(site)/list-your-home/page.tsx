import type { Metadata } from "next";
import { Suspense } from "react";
import { ListYourHome } from "@/components/site/pages/list-your-home";

export const metadata: Metadata = { title: "List your home" };

export default function Page() {
	return (
		<Suspense>
			<ListYourHome />
		</Suspense>
	);
}
