import type { Metadata } from "next";
import { Plan } from "@/components/dash/pages/settings";

export const metadata: Metadata = { title: "Plan and payments" };

export default function Page() {
	return <Plan />;
}
