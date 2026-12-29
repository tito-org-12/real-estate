import type { Metadata } from "next";
import { DashShell } from "@/components/dash/shell";

export const metadata: Metadata = {
	title: { default: "Dashboard", template: "%s | Imitungo Market" },
	robots: { index: false },
};

/* TODO(integration): check the session here (better-auth, src/lib/auth-client.ts) and send people
   without one to /sign-in?next=/dashboard. While the backend is not wired the dashboard shows a sample
   person, so it must not go to production like this. */
export default function DashboardLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return <DashShell>{children}</DashShell>;
}
