/* The dashboard help panel: real content, by topic. */
export const HELP: Record<string, [string, [string, string][]]> = {
	home: [
		"Your overview",
		[
			[
				"Start with To do",
				"Each line is one task. The button takes you straight to it.",
			],
			["Look at your next visits", "Confirm the ones that are still waiting."],
		],
	],
	saved: [
		"Saved homes",
		[
			[
				"Compare",
				"Choose Compare on two or three homes to see price, size and place side by side.",
			],
			["Book a visit", "Pick a day and an hour. The agent confirms."],
			[
				"Remove",
				"Remove a home when you are no longer interested. You can undo it.",
			],
		],
	],
	searches: [
		"Saved searches",
		[
			[
				"Search on the website",
				"Choose a place, a price and a type, then Save search.",
			],
			["Choose how often", "Straight away, once a day or once a week."],
			["Delete what you no longer need", "The messages for that search stop."],
		],
	],
	listings: [
		"Your homes",
		[
			["Add a home", "Photos, size and price. It takes about ten minutes."],
			[
				"Wait for the check",
				"Our team looks at it, usually within one working day.",
			],
			[
				"Open a home",
				"Choose a row to see its views, its steps and what we asked for.",
			],
			["Close it", "Mark it as sold or rented and it leaves the website."],
		],
	],
	leads: [
		"Enquiries",
		[
			["Open it", "Read the message and answer by message or WhatsApp."],
			[
				"Move it forward",
				"New, Contacted, Visit, Offer, Closed. The board shows everyone at once.",
			],
			["Write a private note", "Only you and your team can see it."],
		],
	],
	requests: [
		"Requests for an agent",
		[
			["Accept or decline", "Agents have 24 hours to answer."],
			["Talk first", "The phone number shows after an agent accepts."],
			["Choose one agent", "The owner picks one. The others are told."],
		],
	],
	visits: [
		"Visits",
		[
			["Confirm", "A visit counts only after the host confirms it."],
			["Change the time", "Both sides get a message."],
			["Cancel early", "Tell the other person as soon as you know."],
		],
	],
	messages: [
		"Messages",
		[
			["Choose a conversation", "Unread ones are bold."],
			["Use a quick answer", "The short answers above the box save typing."],
			["Keep it on Imitungo Market", "It helps us if something goes wrong."],
		],
	],
	team: [
		"Your team",
		[
			[
				"Invite an agent",
				"They get a link on their phone. We check their ID first.",
			],
			[
				"Give a role",
				"A manager sees everything. An agent sees their own work.",
			],
			[
				"Pause access",
				"Their homes stay on the website and their enquiries come back to you.",
			],
		],
	],
	plan: [
		"Plan and payments",
		[
			["Check what you use", "You see how much of your plan is used."],
			["Choose how to pay", "MTN MoMo, Airtel Money or a bank transfer."],
			[
				"Promote a home",
				"Open a home in Homes to show it first in the search.",
			],
		],
	],
	settings: [
		"Your details",
		[
			["Keep your phone right", "Codes and visit reminders go to this number."],
			["Choose your messages", "Switch each one on or off."],
			["Save", "Choose Save changes when you are done."],
		],
	],
};
