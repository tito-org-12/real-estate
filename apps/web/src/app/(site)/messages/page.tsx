import type { Metadata } from "next";
import { Suspense } from "react";
import { Messages } from "@/components/site/pages/messages";

export const metadata: Metadata = { title: "Messages" };

export default function Page() {
	return (
		<Suspense>
			<Messages />
		</Suspense>
	);
}
