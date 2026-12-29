import { HomeById } from "@/components/site/home-by-id";

export default async function Page({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	return <HomeById id={Number(id)} />;
}
