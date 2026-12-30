import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashShell } from "@/components/dash/shell";
import { ClosedGate } from "@/components/im/closed";
import { getMe } from "@/lib/session";

export const metadata: Metadata = {
	title: { default: "Dashboard", template: "%s | Imitungo Market" },
	robots: { index: false },
};

/* Only for people signed in. Each call the dashboard makes is checked again by the API. */
export default async function DashboardLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const me = await getMe();
	if (!me || me.suspended) redirect("/sign-in?next=/dashboard");
	return (
		<ClosedGate>
			<DashShell>{children}</DashShell>
		</ClosedGate>
	);
}
