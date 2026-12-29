/* Dashboard shapes, with the design's names. The API adopts these at integration. */

export type Role = "buyer" | "owner" | "agent" | "agency";

export type HomeStatus =
	| "Live"
	| "In review"
	| "Needs changes"
	| "Paused"
	| "Sold"
	| "Rented";

export type DashType = "House" | "Apartment" | "Commercial" | "Land";

/** a home in someone's dashboard: owned, listed by an agent, or saved */
export type DashHome = {
	id: number;
	title: string;
	district: string;
	sector: string;
	type: DashType;
	deal: "Sale" | "Rent";
	/** whole Rwf; rent is a month */
	price: number;
	/** the price before it went down */
	was?: number;
	deposit?: number;
	beds: number;
	size: number;
	furnished?: boolean;
	status: HomeStatus;
	/** why Imitungo Market asked for changes */
	reason?: string;
	agent?: string;
	owner?: string;
	views: number;
	checked?: boolean;
	/** a live home with changes waiting for the check */
	pending?: boolean;
	upi?: string;
	desc?: string;
	photos?: number;
};

export const STAGES = ["New", "Contacted", "Visit", "Offer", "Closed"] as const;
export type Stage = (typeof STAGES)[number];

export type Lead = {
	id: number;
	name: string;
	phone: string;
	home: number;
	stage: Stage;
	/** "" while nobody has it */
	agent: string;
	time: string;
	msg: string;
	note: string;
};

/** n is days from today (0 today, -2 two days ago) */
export type Day = { n: number; d: string; s: string };

export type VisitStatus = "Confirmed" | "Requested" | "Done" | "Cancelled";
export type Visit = {
	id: number;
	home: number;
	buyer: string;
	host: string;
	day: number;
	time: string;
	status: VisitStatus;
};

/** a conversation between two people about one home; msgs are [who, text] */
export type Talk = {
	id: number;
	a: string;
	b: string;
	about: string;
	time: string;
	/** the person who has not read the last message */
	unread?: string;
	msgs: [string, string][];
};

export type AskStatus =
	| "Waiting"
	| "Accepted"
	| "Declined"
	| "Your agent"
	| "Not chosen";

/** an owner's request for agents */
export type OwnerAsk = {
	ref: string;
	owner: string;
	home: string;
	type: DashType;
	district: string;
	sector: string;
	deal: "Sale" | "Rent";
	beds: number;
	size: number;
	amount: number;
	note: string;
	contact: string;
	left: string;
	agents: { name: string; agency: string; status: AskStatus }[];
};

export type Member = {
	name: string;
	phone: string;
	role: "Manager" | "Agent";
	status: "Active" | "Invited" | "Paused";
};

export type Person = { name: string; sub: string };

export type Profile = {
	name: string;
	phone: string;
	email: string;
	lang: string;
	areas?: string;
	spoken?: string;
	bio?: string;
	address?: string;
	tin?: string;
};

export type SavedSearch = {
	id: number;
	name: string;
	what: string;
	fresh: string;
	every: string;
};
