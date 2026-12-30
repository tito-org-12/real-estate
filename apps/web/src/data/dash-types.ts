/* Dashboard shapes, with the design's names. API rows are turned into these in dash-data.ts. */

export type Role = "buyer" | "owner" | "agent" | "agency";

export type HomeStatus =
	| "Live"
	| "In review"
	| "Needs changes"
	| "Paused"
	| "Sold"
	| "Rented"
	/** taken off the website by staff */
	| "Hidden";

export type DashType = "House" | "Apartment" | "Commercial" | "Land";

/** a home in someone's dashboard: owned, listed by an agent, or saved */
export type DashHome = {
	id: string;
	/** shows first in search until then (ms) */
	promotedUntil?: number;
	/** the waiting payment of a promotion asked for */
	promoteWaiting?: string;
	/** the person who listed it */
	ownerId?: string;
	/** the version the person saw, sent back with each change (two people cannot overwrite each other) */
	version?: number;
	/** the cover photo (Cloudinary id or sample name) */
	cover?: string;
	/** all photos, in order, for editing */
	photoList?: { publicId: string; alt: string }[];
	lat?: number;
	lng?: number;
	baths?: number;
	priceOnRequest?: boolean;
	garden?: boolean;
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
	id: string;
	buyerId: string;
	/** in an agency: the agent it was given to */
	agentId: string | null;
	/** the conversation with the buyer about this home, if there is one */
	conversationId: string | null;
	name: string;
	phone: string;
	home: string;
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
	id: string;
	home: string;
	/** the moment, for the API; day and time are in Kigali */
	startsAt: string;
	/** am I the one visiting, or the one showing the home */
	mine: "visitor" | "host";
	buyer: string;
	host: string;
	day: number;
	time: string;
	status: VisitStatus;
};

/** a conversation with one person, about one home or none */
export type Talk = {
	id: string;
	/** the other person's name */
	with: string;
	homeId: string | null;
	about: string;
	time: string;
	preview: string;
	/** I have not read the last message */
	unread: boolean;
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
	id: string;
	/** empty until they join */
	userId: string;
	name: string;
	email: string;
	role: "Manager" | "Agent";
	status: "Active" | "Invited" | "Paused";
	/** joined, but not an approved agent yet */
	notAgent?: boolean;
};

export type Person = { id: string; name: string; sub: string };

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


