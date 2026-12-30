import type { Metadata } from "next";
import { AdminAgents } from "@/components/admin/pages/tables";

export const metadata: Metadata = { title: "Agents" };

export default function Page() {
	return <AdminAgents />;
}
