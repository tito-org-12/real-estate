import { GuidePage } from "@/components/site/pages/guides";

export default async function Page({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	return <GuidePage slug={slug} />;
}
