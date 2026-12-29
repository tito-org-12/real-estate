/* What Admin works with. Names follow the Admin design; at integration the API adopts or maps them. */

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
	| "Sold";

export type AdminHome = {
	id: number;
	title: string;
	place: string;
	type: "House" | "Apartment" | "Land";
	deal: "Sale" | "Rent";
	/** whole Rwf, a month when deal is Rent */
	price: number;
	by: string;
	status: HomeCheck;
	views: number;
	sent: string;
	/** the land parcel number; "" when none was given */
	upi: string;
	/** the land title was checked against the parcel number and owner */
	checked?: boolean;
	/** what the person must change, when sent back */
	reason?: string;
};

export type AgentStatus = "Applied" | "Approved" | "Suspended";
export type AdminAgent = {
	name: string;
	email: string;
	phone: string;
	agency: string;
	areas: string;
	homes: number;
	status: AgentStatus;
	since: string;
};

export type ReqStatus = "No agent" | "No reply" | "Waiting" | "Agent chosen";
export type OwnerRequest = {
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
	name: string;
	phone: string;
	kind: "Buyer" | "Owner" | "Agency manager";
	joined: string;
	status: "Active" | "Suspended";
};

export type GuideCat = "Buying" | "Selling" | "Renting";
export type Post = {
	id: number;
	title: string;
	cat: GuideCat;
	by: string;
	when: string;
	status: "Published" | "Draft";
	body: string;
};

export type Report = {
	ref: string;
	time: string;
	level: "Urgent" | "Normal";
	subject: string;
	/** a home (id is the home id) or a person (id is their name) */
	kind: "home" | "user";
	id: number | string;
	reason: string;
	by: string;
	/** "Open", or what was done */
	state: string;
};

export type StaffMember = {
	name: string;
	email: string;
	role: StaffRole;
	status: "Active" | "Invited";
};

export type Payment = {
	ref: string;
	who: string;
	what: string;
	amount: number;
	day: string;
	by: string;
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
};
