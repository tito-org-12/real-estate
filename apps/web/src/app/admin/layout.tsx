import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/shell";

export const metadata: Metadata = {
	title: { default: "Admin", template: "%s | Imitungo Market Admin" },
	robots: { index: false, follow: false },
};

/* TODO(integration): check the session here and let in only staff (better-auth, src/lib/auth-client.ts);
   send everyone else to /sign-in?next=/admin. The staff role must come from the server, and every
   Admin action must be checked again on the server: hiding a page in the menu protects nothing.
   While the backend is not wired Admin shows a sample staff member, so it must not go to production like this. */
export default function AdminLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return <AdminShell>{children}</AdminShell>;
}
