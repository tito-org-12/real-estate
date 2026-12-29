import type { Metadata } from "next";
import { AdminOwners } from "@/components/admin/pages/tables";

export const metadata: Metadata = { title: "Owner requests" };

export default function Page() {
	return <AdminOwners />;
}
