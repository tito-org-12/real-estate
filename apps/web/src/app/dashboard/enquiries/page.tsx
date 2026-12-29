import type { Metadata } from "next";
import { Enquiries } from "@/components/dash/pages/tables";

export const metadata: Metadata = { title: "Enquiries" };

export default function Page() {
	return <Enquiries />;
}
