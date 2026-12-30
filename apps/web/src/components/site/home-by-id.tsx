"use client";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { useHome } from "@/data/hooks";
import type { Home } from "@/data/types";
import { HomeDetail } from "./home-detail";

export function HomeById({ id, initial }: { id: string; initial: Home }) {
	const { data } = useHome(id, initial);
	if (data === null) notFound();
	const home = data ?? initial;
	return (
		<Suspense>
			<HomeDetail key={home.id} home={home} />
		</Suspense>
	);
}
