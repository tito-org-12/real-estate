import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/shell";
import { TwoStepGate } from "@/components/admin/two-step";
import { getMe } from "@/lib/session";

export const metadata: Metadata = {
	title: { default: "Admin", template: "%s | Imitungo Market Admin" },
	robots: { index: false, follow: false },
};

/* Only for staff. The role comes from the server, and every Admin call is checked again there
   (packages/api/src/permissions.ts): hiding a page in the menu protects nothing by itself.
   Someone who is not staff gets "not found", so the page does not say Admin exists. */
export default async function AdminLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const me = await getMe();
	if (!me) redirect("/sign-in?next=/admin");
	if (!me.adminPages.length) notFound();
	return (
		<TwoStepGate>
			<AdminShell>{children}</AdminShell>
		</TwoStepGate>
	);
}
