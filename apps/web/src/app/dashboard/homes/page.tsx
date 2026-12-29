import type { Metadata } from "next";
import { Homes } from "@/components/dash/pages/tables";

export const metadata: Metadata = { title: "Homes" };

export default function Page() {
	return <Homes />;
}
