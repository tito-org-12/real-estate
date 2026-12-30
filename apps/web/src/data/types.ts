/* Imitungo Market data, in the design's words. API rows are turned into these in from-api.ts. */

export type Deal = "Buy" | "Rent";
export type HomeType = "Houses" | "Apartments" | "Commercial" | "Land";

/** who to talk to about a home: the owner, or later the agent who lists it */
export type Contact = {
	id: string;
	name: string;
	/** "Owner", or the agency's name */
	sub: string;
	/** the agent's page, when the contact is an agent */
	slug?: string;
};

export type Home = {
	/** text: made by the browser when the home was listed */
	id: string;
	/** paid to show first in search for a few days */
	promoted?: boolean;
	title: string;
	/** "Sector, District", e.g. "Nyarutarama, Gasabo" */
	place: string;
	deal: Deal;
	/** whole Rwf; a month when deal is Rent */
	amount: number;
	/** the price before the last drop */
	was?: number;
	priceOnRequest?: boolean;
	deposit?: number;
	beds: number;
	baths: number;
	m2: number;
	type: HomeType;
	/** what the first photo shows, for alt text */
	label: string;
	/** "Land title checked" */
	checked?: boolean;
	garden?: boolean;
	furnished?: boolean;
	/** photo names: Cloudinary public ids, or sample names under /photos; the first is the cover */
	photos: string[];
	/** pin position in map/rwanda.svg units (2000 x 1769), for the drawn map */
	x: number;
	y: number;
	/** the public point: moved 200 to 400 m from the home by the server, once */
	lat: number;
	lng: number;
	description: string;
	/** live, or sold / rented for links people kept; the owner and staff also see other statuses */
	status: string;
	contact: Contact;
	liveAt?: string;
};

export type Agent = {
	/** the agent's account, for writing to them */
	userId: string;
	/** the profile address, /agents/<slug> */
	slug: string;
	name: string;
	agency: string;
	/** the kind of homes, or "All kinds of homes" */
	spec: HomeType | "All kinds of homes";
	/** Kigali, Musanze, Rubavu or Nationwide */
	city: string;
	areas: string;
	years: number;
	langs: string;
	phone: string;
	about: string;
};

export type GuideKind = "Buying" | "Selling" | "Renting";

export type Guide = {
	slug: string;
	cat: GuideKind;
	date: string;
	pic: string;
	title: string;
	excerpt: string;
	cta: string;
	/** where the guide's button goes */
	to: "search-buy" | "search-rent" | "list-your-home";
	parts: { h: string; t: string }[];
};

export type Message = { id?: string; mine: boolean; text: string; at?: string };

export type Thread = {
	id: string;
	name: string;
	sub?: string;
	time: string;
	prop: string;
	preview: string;
	msgs: Message[];
};

export type Faq = { cat: string; q: string; a: string; top?: boolean };

export type Sort = "new" | "low" | "high";

export type Filters = {
	deal: Deal;
	text: string;
	type: HomeType | "All";
	min: string;
	max: string;
	beds: number;
	sort: Sort;
	checked: boolean;
	garden: boolean;
	furnished: boolean;
};

export const NO_FILTERS: Filters = {
	deal: "Buy",
	text: "",
	type: "All",
	min: "",
	max: "",
	beds: 0,
	sort: "new",
	checked: false,
	garden: false,
	furnished: false,
};

export type OwnerForm = {
	purpose: "Sell it" | "Rent it out";
	type: "House" | "Apartment" | "Commercial" | "Land";
	district: string;
	sector: string;
	beds: string;
	size: string;
	price: string;
	upi: string;
	note: string;
	name: string;
	phone: string;
	email: string;
	contact: "WhatsApp" | "Phone call" | "Email";
	place: "In Rwanda" | "Abroad";
	agents: string[];
	consent: boolean;
};

export type AgentAnswer =
	| "Waiting"
	| "Accepted"
	| "Declined"
	| "Your agent"
	| "Not chosen"
	| "No reply";

/** "Ask an agent": what the owner sent, and how each agent answered */
export type OwnerRequest = OwnerForm & {
	id: string;
	ref: string;
	open: boolean;
	answers: {
		id: string;
		name: string;
		agency: string;
		slug: string;
		status: AgentAnswer;
		conversationId: string | null;
	}[];
};
