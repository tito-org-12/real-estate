import { AgentProfile } from "@/components/site/pages/agents";

export default async function Page({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	return <AgentProfile slug={slug} />;
}
