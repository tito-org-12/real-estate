/* What Admin works with, in the Admin design's words. API rows are turned into these in admin-data.ts. */

export type StaffRole = "Admin" | "Home checker" | "Support" | "Editor";

export type AdminView =
	| "home"
	| "listings"
	| "agents"
	| "owners"
	| "users"
	| "reports"
	| "payments"
	| "content"
	| "staff"
	| "settings";

export type HomeCheck =
	| "In review"
	| "Live"
	| "Needs changes"
	| "Hidden"
	| "Paused"
	| "Sold"
	| "Rented";

export type AdminHome = {
	id: string;
	/** the version staff saw, sent back with each action */
	version: number;
	/** Cloudinary ids, in order */
	photos: string[];
	ownerEmail: string;
	ownerPhone: string;
	/** a live home with an edit waiting for the check */
	changeWaiting?: boolean;
	title: string;
	place: string;
	type: "House" | "Apartment" | "Land" | "Commercial";
	deal: "Sale" | "Rent";
	/** whole Rwf, a month when deal is Rent */
	price: number;
	by: string;
	status: HomeCheck;
	views: number;
	sent: string;
	/** when it started waiting for a check (ms), for "late" against Admin settings */
	waitingSince: number;
	/** the land parcel number; "" when none was given */
	upi: string;
	/** the land title was checked against the parcel number and owner */
	checked?: boolean;
	/** what the person must change, when sent back */
	reason?: string;
};

export type AgentStatus = "Applied" | "Approved" | "Suspended";
export type AdminAgent = {
	userId: string;
	/** when they applied (ms), for "late" against Admin settings */
	appliedAt: number;
	slug: string;
	/** in full: staff check it against the ID photo */
	nationalId: string;
	hasIdPhoto: boolean;
	market: string;
	/** why it was paused */
	reason?: string;
	name: string;
	email: string;
	phone: string;
	agency: string;
	areas: string;
	homes: number;
	status: AgentStatus;
	since: string;
};

export type ReqStatus = "No agent" | "No reply" | "Waiting" | "Agent chosen" | "Cancelled";
export type OwnerRequest = {
	id: string;
	district: string;
	/** the agents already asked, with their answers */
	asked: { id: string; name: string; status: string }[];
	ref: string;
	home: string;
	deal: "Sale" | "Rent";
	owner: string;
	lives: string;
	by: string;
	price: string;
	status: ReqStatus;
	agents: string[];
	time: string;
	note: string;
};

export type AdminUser = {
	id: string;
	email: string;
	name: string;
	phone: string;
	kind: "Buyer" | "Owner" | "Agency manager" | "Staff";
	joined: string;
	status: "Active" | "Suspended";
};

export type GuideCat = "Buying" | "Selling" | "Renting";
export type Post = {
	/** empty for a new guide */
	id: string;
	slug: string;
	title: string;
	cat: GuideCat;
	excerpt: string;
	/** a Cloudinary id, or a photo name from public/photos; "" when none yet */
	cover: string;
	to: "search-buy" | "search-rent" | "list-your-home";
	cta: string;
	/** the parts as editors type them: "## Heading" lines, each followed by its text */
	body: string;
	by: string;
	when: string;
	status: "Published" | "Draft";
};

export type Report = {
	id: string;
	ref: string;
	time: string;
	level: "Urgent" | "Normal";
	subject: string;
	/** about a home (homeId) or a person (userId) */
	kind: "home" | "user";
	homeId: string | null;
	userId: string | null;
	reason: string;
	details: string;
	/** "Ana Uwase (ana@…)", or "A visitor" when they were signed out */
	by: string;
	/** other open reports on the same home or person */
	others: number;
	open: boolean;
	/** when closed: what was done, and staff's words */
	state: string;
};

export type StaffMember = {
	/** the person; empty for an invite waiting for a first sign-in */
	id: string;
	name: string;
	email: string;
	role: StaffRole;
	status: "Active" | "Invited";
	/** an authenticator app is set up */
	twoStep: boolean;
};

export type Payment = {
	id: string;
	ref: string;
	who: string;
	email: string;
	what: string;
	amount: number;
	day: string;
	by: string;
	method: "mtn" | "airtel" | "bank";
	/** the payer's MoMo or bank transaction reference */
	payerRef: string;
	note: string;
	status: "Paid" | "Waiting" | "Failed";
};

export type LogLine = { text: string; who: string; time: string };

export type AdminSettings = {
	auto: boolean;
	homeHours: string;
	agentHours: string;
	replyHours: string;
	maxAgents: string;
	needId: boolean;
	twoStep: boolean;
	closed: boolean;
	/** charge for agent and agency plans; off during the launch */
	billing: boolean;
};

