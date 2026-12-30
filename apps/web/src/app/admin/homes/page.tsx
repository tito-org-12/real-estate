import type { Metadata } from "next";
import { AdminHomes } from "@/components/admin/pages/tables";

export const metadata: Metadata = { title: "Homes" };

export default function Page() {
	return <AdminHomes />;
}
