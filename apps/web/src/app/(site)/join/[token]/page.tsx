import type { Metadata } from "next";
import { JoinAgency } from "@/components/site/pages/join";

export const metadata: Metadata = { title: "Join an agency", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
	const { token } = await params;
	return <JoinAgency token={token} />;
}
