import type { Metadata } from "next";
import { AdminReports } from "@/components/admin/pages/reports";

export const metadata: Metadata = { title: "Reports" };

export default function Page() {
	return <AdminReports />;
}
