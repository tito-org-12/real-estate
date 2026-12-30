/* Admin's page names, the help text for each page, and the lists staff tick before approving a home
   or an agent. What each role may open is on the server (packages/api/src/permissions.ts). */
import type { AdminView } from "./admin-types";

export const PAGES: Record<AdminView, string> = {
	home: "Overview",
	listings: "Homes",
	agents: "Agents",
	owners: "Owner requests",
	users: "Users",
	reports: "Reports",
	payments: "Payments",
	content: "Guides",
	staff: "Staff",
	settings: "Settings",
};
export const HELP: Record<AdminView, [string, string][]> = {
	home: [
		["Start with To do", "The oldest and most urgent work is first."],
		["Follow the team", "You see who did what, and when."],
	],
	listings: [
		["Open a home to check", "Homes in review come first."],
		[
			"Tick each check",
			"Look at the photos, the price, the person and the land title.",
		],
		[
			"Approve or send back",
			"If you send it back, say exactly what to change.",
		],
	],
	agents: [
		["Open a new agent", "Compare the ID, the photo and the agency letter."],
		["Tick the checks", "Call the number to be sure it works."],
		["Approve or reject", "An approved agent appears on the website."],
	],
	owners: [
		[
			"Open a request without an agent",
			"The owner described the home and the price.",
		],
		[
			"Choose up to three agents",
			"Agents who work in that district come first.",
		],
		["Send", "Each agent has 24 hours to answer."],
	],
	users: [
		["Find a person", "Search a name or a phone number."],
		["Suspend", "They cannot sign in or write to anyone."],
		[
			"Delete only when asked",
			"It cannot be brought back after you leave the page.",
		],
	],
	reports: [
		["Read what happened", "Urgent reports are about money or false photos."],
		["Hide or suspend", "You can undo it."],
		["Dismiss", "Use it when nothing is wrong."],
	],
	payments: [
		["Look for failed payments", "Send the person a reminder."],
		["Confirm bank transfers", "Mark them as paid when the money arrives."],
	],
	content: [
		["Write a guide", "Plain words, one idea in each part."],
		["Save a draft", "Nobody sees it until you publish."],
		["Publish", "It appears on the Guides page."],
	],
	staff: [
		["Add a person", "They get an invite by email."],
		[
			"Give the smallest role that works",
			"The table shows what each role can open.",
		],
	],
	settings: [
		["Change a rule", "It applies to everyone."],
		["Save changes", "Nothing changes until you save."],
	],
};
export const HOME_CHECKS = [
	"The photos are real and match each other",
	"The price makes sense for the area",
	"The home is not already on Imitungo Market",
	"The person is the owner or has permission to list it",
];
export const AGENT_CHECKS = [
	"The name and the 16 digits match the ID photo",
	"The agency confirmed this person works there, or they work alone",
	"The phone number was answered",
];
