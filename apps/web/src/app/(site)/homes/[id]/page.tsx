import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { HomeById } from "@/components/site/home-by-id";
import { homeFromApi } from "@/data/from-api";
import { priceText } from "@/data/format";
import { client } from "@/utils/orpc";

/* The home loads on the server: a home that is not there gives a real "not found", and Google can
   read the page. The browser then keeps it fresh (useHome). */
const load = cache(async (id: string) => {
	try {
		return homeFromApi(await client.homes.get({ id }));
	} catch (e) {
		const status = (e as { status?: number }).status;
		if (status === 404) return null;
		// closed for repairs (Admin settings): the layout shows the notice instead of the page
		if (status === 503) return "closed" as const;
		throw e;
	}
});

export async function generateMetadata({
	params,
}: {
	params: Promise<{ id: string }>;
}): Promise<Metadata> {
	const home = await load((await params).id);
	if (home === "closed") return { title: "Closed for repairs" };
	if (!home) return { title: "Home not found" };
	return {
		title: home.title,
		description: `${home.title}, ${home.place}. ${home.priceOnRequest ? "Price on request" : priceText(home)}.`,
	};
}

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	const home = await load(id);
	if (home === "closed") return null;
	if (!home) notFound();
	return <HomeById id={id} initial={home} />;
}
