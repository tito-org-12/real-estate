import type { Metadata } from "next";
import { Suspense } from "react";
import { Guides } from "@/components/site/pages/guides";
import { guideFromApi } from "@/data/from-api";
import { client } from "@/utils/orpc";

export const metadata: Metadata = { title: "Guides" };
// a guide published in Admin shows within 5 minutes
export const revalidate = 300;

/* The list loads on the server, so Google reads it; the browser keeps it fresh */
export default async function Page() {
	const initial = await client.guides
		.list()
		.then((l) => l.map(guideFromApi))
		.catch(() => undefined);
	return (
		<Suspense>
			<Guides initial={initial} />
		</Suspense>
	);
}
