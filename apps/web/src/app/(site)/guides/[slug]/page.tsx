import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { GuidePage } from "@/components/site/pages/guides";
import { guideFromApi } from "@/data/from-api";
import { client } from "@/utils/orpc";

export const revalidate = 300;

/* The guide loads on the server: a real "not found", and a page Google can read */
const load = cache(async (slug: string) => {
	try {
		return guideFromApi(await client.guides.get({ slug }));
	} catch (e) {
		const status = (e as { status?: number }).status;
		if (status === 404) return null;
		// closed for repairs, or the API is down: the browser tries again
		return undefined;
	}
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
	const g = await load((await params).slug);
	if (g === null) return { title: "Guide not found" };
	return g ? { title: g.title, description: g.excerpt } : { title: "Guides" };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
	const { slug } = await params;
	const g = await load(slug);
	if (g === null) notFound();
	return <GuidePage slug={slug} initial={g} />;
}
