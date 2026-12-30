import type { Metadata } from "next";
import { DashMessages } from "@/components/dash/pages/messages";

export const metadata: Metadata = { title: "Messages" };

export default function Page() {
	return <DashMessages />;
}
