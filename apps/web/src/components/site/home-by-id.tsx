"use client";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { useHome } from "@/data/hooks";
import { HomeDetail } from "./home-detail";

export function HomeById({ id }: { id: number }) {
	const { data, isPending } = useHome(id);
	if (isPending) return <div className="page" />;
	if (!data) notFound();
	return (
		<Suspense>
			<HomeDetail key={data.id} home={data} />
		</Suspense>
	);
}
