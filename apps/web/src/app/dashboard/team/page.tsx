import type { Metadata } from "next";
import { Team } from "@/components/dash/pages/tables";

export const metadata: Metadata = { title: "Team" };

export default function Page() {
	return <Team />;
}
