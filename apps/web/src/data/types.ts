/* Imitungo Market data, in the design's words. The API adopts these at integration time
   (today it has listings with type apartment/house/villa/studio and meta jsonb). */

export type Deal = "Buy" | "Rent";
export type HomeType = "Houses" | "Apartments" | "Commercial" | "Land";

export type Home = {
	id: number;
	title: string;
	/** "Sector, District", e.g. "Nyarutarama, Gasabo" */
	place: string;
	deal: Deal;
	/** whole Rwf; a month when deal is Rent */
	amount: number;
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
	/** photo names under /photos, the first is the cover */
	photos: string[];
	/** pin position in map/rwanda.svg units (2000 x 1769), for the drawn map */
	x: number;
	y: number;
	/** where the home is, near enough: the area, never the door. TODO(integration): the API sends a point
	    moved a few hundred metres at random, and keeps the exact one for after a visit is booked. */
	lat: number;
	lng: number;
	agent: string;
};

export type Agent = {
	name: string;
	agency: string;
	spec: HomeType;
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

export type Message = { mine: boolean; text: string };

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
	| "Not chosen";

/** "Ask an agent": what the owner sent, and how each agent answered */
export type OwnerRequest = OwnerForm & {
	ref: string;
	answers: { name: string; agency: string; status: AgentAnswer }[];
};
