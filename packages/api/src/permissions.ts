/* What each staff role can open in Admin. One table for the server (staffProcedure) and the website
   (the Admin menu): hiding a page in the menu protects nothing by itself. Keep this file free of imports. */

export const STAFF_ROLES = ["admin", "checker", "support", "editor"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const ADMIN_PAGES = [
	"home",
	"listings",
	"agents",
	"owners",
	"users",
	"reports",
	"payments",
	"content",
	"staff",
	"settings",
] as const;
export type AdminPage = (typeof ADMIN_PAGES)[number];

export const CAN: Record<StaffRole, readonly AdminPage[]> = {
	admin: ADMIN_PAGES,
	checker: ["home", "listings", "reports"],
	support: ["home", "agents", "owners", "users", "reports"],
	editor: ["home", "content"],
};

export const ROLE_NAME: Record<StaffRole, string> = {
	admin: "Admin",
	checker: "Home checker",
	support: "Support",
	editor: "Editor",
};

export const isStaffRole = (x: unknown): x is StaffRole =>
	typeof x === "string" && (STAFF_ROLES as readonly string[]).includes(x);

export const can = (role: string | null | undefined, page: AdminPage) =>
	isStaffRole(role) && CAN[role].includes(page);
