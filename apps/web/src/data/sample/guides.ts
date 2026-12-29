import type { Guide, GuideKind } from "../types";

/* Guides give plain advice only: no market figures. A draft never shows on the website. */
type Raw = {
	cat: GuideKind;
	date: string;
	pic: string;
	title: string;
	excerpt: string;
	cta: string;
	to: string;
	parts: [string, string][];
};
const RAW: Raw[] = [
	{
		cat: "Buying",
		date: "28 Aug 2026",
		pic: "porch",
		title: "How to check a home before you buy it",
		excerpt: "Four checks to make before you pay anything.",
		cta: "Search homes",
		to: "listings",
		parts: [
			[
				"Visit twice",
				"Go once in the day and once in the evening. Listen for noise, look at the road, and check the water pressure and the lights.",
			],
			[
				"Look for damage",
				"Check the walls and ceilings for cracks and damp. Open every door, window and tap.",
			],
			[
				"Compare the names",
				"The name on the land title should match the ID of the person who is selling. If it does not, ask why before you go on.",
			],
			[
				"Pay only when it is written",
				"Do not pay to visit a home. Pay a deposit only after both sides have signed a written agreement.",
			],
		],
	},
	{
		cat: "Selling",
		date: "24 Aug 2026",
		pic: "living",
		title: "Papers to prepare before you list a home",
		excerpt: "Have these ready and your home can be checked faster.",
		cta: "List your home",
		to: "sell",
		parts: [
			["Your ID", "Use the same name that is on the land title."],
			[
				"The land title",
				"Keep a clear copy. Imitungo Market uses the parcel number (UPI) to check the title. Buyers never see the number.",
			],
			[
				"Permission, if you are not the owner",
				"Ask the owner for a signed letter that lets you sell or rent the home.",
			],
			["Clear photos", "Take one photo of the front and one of each room."],
		],
	},
	{
		cat: "Renting",
		date: "19 Aug 2026",
		pic: "corner",
		title: "What to agree before you rent a home",
		excerpt: "Talk about these points first, then write them down.",
		cta: "See homes to rent",
		to: "rent",
		parts: [
			[
				"Rent and deposit",
				"Agree the amount, the payment day and when the deposit comes back.",
			],
			[
				"Water, power and internet",
				"Ask who pays for each one and how it is measured.",
			],
			["Repairs", "Agree who fixes what, and how fast."],
			[
				"Leaving",
				"Agree how much notice each side gives. Take photos of every room on the first day.",
			],
		],
	},
	{
		cat: "Buying",
		date: "11 Aug 2026",
		pic: "estate",
		title: "How to work out what you can afford",
		excerpt: "Start from what you earn, not from the price.",
		cta: "Search homes",
		to: "listings",
		parts: [
			[
				"Write down your month",
				"List what you earn and what you spend. What is left is the most you can pay each month.",
			],
			[
				"Keep some money back",
				"Leave enough for repairs, moving and a difficult month.",
			],
			[
				"Ask about every cost",
				"Ask the agent and the land office which fees come on top of the price.",
			],
			[
				"Compare more than one bank",
				"Ask each bank for the total you will pay back, not only the monthly amount.",
			],
		],
	},
	{
		cat: "Selling",
		date: "4 Aug 2026",
		pic: "kitchen",
		title: "How to take good photos of your home",
		excerpt: "A phone is enough if the light is good.",
		cta: "List your home",
		to: "sell",
		parts: [
			[
				"Use daylight",
				"Take photos in the morning or late afternoon. Open the curtains and switch on the lights.",
			],
			["Tidy first", "Clear the tables, the floor and the kitchen worktop."],
			[
				"Stand in the corner",
				"Hold the phone level at chest height so the whole room is visible.",
			],
			[
				"Be honest",
				"Show the home as it is today. Imitungo Market checks that the photos match the home.",
			],
		],
	},
];

const TO: Record<string, Guide["to"]> = {
	listings: "search-buy",
	rent: "search-rent",
	sell: "list-your-home",
};
const slug = (t: string) =>
	t
		.toLowerCase()
		.replace(/[^a-z]+/g, "-")
		.replace(/^-|-$/g, "");

export const GUIDES: Guide[] = RAW.map((g) => ({
	...g,
	slug: slug(g.title),
	to: TO[g.to],
	parts: g.parts.map(([h, t]) => ({ h, t })),
}));
export const GUIDE_KINDS = ["All", "Buying", "Renting", "Selling"] as const;
