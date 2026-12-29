import type { Metadata } from "next";
import { Visits } from "@/components/dash/pages/requests";

export const metadata: Metadata = { title: "Visits" };

export default function Page() {
	return <Visits />;
}
