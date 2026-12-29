import type { Faq } from "../types";

const RAW: [string, string, string, number?][] = [
	[
		"Finding a home",
		"Do I pay to visit a home?",
		"No. A visit is always free. If someone asks for money before a visit, choose Report this home on its page.",
		1,
	],
	[
		"Finding a home",
		'What does "Land title checked" mean?',
		"We compared the parcel number (UPI) and the owner's name with the land title. Look at it again at the land office before you pay.",
		1,
	],
	[
		"Finding a home",
		"How do I book a visit?",
		"Open the home, choose a day and an hour, and send. The agent confirms, and you see the answer in Messages.",
	],
	[
		"Finding a home",
		"Can I hear about new homes?",
		"Yes. Search, then choose Save search. You can stop the messages at any time in your account.",
	],
	[
		"Selling and renting out",
		"What does it cost to list a home?",
		"It is free for owners. Agents pay for a plan. You can also pay to show a home first in the search, but you do not have to.",
		1,
	],
	[
		"Selling and renting out",
		"How long does the check take?",
		"We answer within 24 hours. You can follow each step in your account.",
		1,
	],
	[
		"Selling and renting out",
		"My home was sent back. What now?",
		"Open My homes and read the note from our team. Change what it asks for and send the home again.",
	],
	[
		"Selling and renting out",
		"What happens when I ask for an agent?",
		"We send your request to up to three agents. Each has 24 hours to answer. They see your phone number only after they accept.",
	],
	[
		"For agents",
		"How do I become an agent on Imitungo Market?",
		"Fill in the form with your ID and a letter from your agency. We answer within two working days.",
	],
	[
		"For agents",
		"Where do I find the people who wrote to me?",
		"Open Enquiries in your dashboard. Move each person forward as you work with them.",
	],
	[
		"Your account",
		"I did not get the sign-in code",
		"Check that the phone number is right, wait one minute and choose Send a new code.",
	],
];
export const FAQ: Faq[] = RAW.map(([cat, q, a, top]) => ({
	cat,
	q,
	a,
	top: !!top,
}));

/* "How it works", one tab per kind of person */
export const HOW: Record<string, [string, string][]> = {
	Buy: [
		[
			"Search",
			"Choose a place, a price and a type. Save the search to hear about new homes.",
		],
		["Compare", "Save homes with the heart and put up to three side by side."],
		[
			"Visit",
			"Book a day and an hour on the page of the home. Visits are free.",
		],
		[
			"Agree",
			"Check the papers, make an offer to the agent, and sign before you pay.",
		],
	],
	Rent: [
		["Search", "Choose Rent, a place and the most you can pay each month."],
		["Ask", "Send a message to ask about water, power and the deposit."],
		["Visit", "Book a visit. Take photos of anything that is broken."],
		[
			"Move in",
			"Sign the agreement, then pay the deposit and the first month.",
		],
	],
	Sell: [
		["Add your home", "Photos, size and price."],
		["We check it", "Within 24 hours. You can follow each step."],
		["Answer people", "Messages and visits come to your account."],
		["Close it", "Mark the home as sold or rented and it leaves the website."],
	],
	"Work as an agent": [
		["Send your papers", "Your ID and a letter from your agency."],
		["Add your homes", "Each home is checked before people see it."],
		["Follow your enquiries", "Move each person from New to Closed."],
		["Answer owners", "Accept a request to see the owner's phone number."],
	],
};

/* "Report this home": what is wrong */
export const WHY = [
	"The photos show a different home",
	"Someone asked for money before a visit",
	"It is already sold or rented",
	"The price or details are wrong",
	"Something else",
];

/* "Book a visit": hours people can choose. Sample days start on 3 September 2026. */
export const HOURS = [
	"09:00",
	"10:00",
	"11:00",
	"12:00",
	"14:00",
	"15:00",
	"16:00",
	"17:00",
];
export const DAY0 = new Date(2026, 8, 3);
export const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
