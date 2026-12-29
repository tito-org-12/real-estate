import type { Metadata } from "next";
import { AdminGuides } from "@/components/admin/pages/tables";

export const metadata: Metadata = { title: "Guides" };

export default function Page() {
	return <AdminGuides />;
}
