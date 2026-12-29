import type { Thread } from "../types";

type Raw = Omit<Thread, "id"> & { id: number };
const RAW: Raw[] = [
	{
		id: 1,
		name: "Aline Kayitesi",
		sub: "Ridge & Co. Properties",
		time: "09:41",
		prop: "Hillside Villa",
		preview: "Thursday at 11:00 works on my side.",
		msgs: [
			{
				mine: true,
				text: "Hello, is the Hillside Villa still available for viewing this week?",
			},
			{
				mine: false,
				text: "It is. I have Thursday morning or Friday afternoon open.",
			},
			{ mine: true, text: "Thursday would be better. Is 11:00 possible?" },
			{
				mine: false,
				text: "Thursday at 11:00 works on my side. I will send the gate details the evening before.",
			},
		],
	},
	{
		id: 2,
		name: "Daniel Mugisha",
		sub: "Meridian Estates",
		time: "Yesterday",
		prop: "Corner office on KN 4",
		preview: "Service charge is Rwf 6,000 per m² a month.",
		msgs: [
			{ mine: true, text: "What is the service charge on the corner office?" },
			{
				mine: false,
				text: "Service charge is Rwf 6,000 per m² a month, which includes security and common area maintenance.",
			},
		],
	},
	{
		id: 3,
		name: "Sarah Uwase",
		sub: "Uwase & Partners",
		time: "Mon",
		prop: "Rosewood Residences 12B",
		preview: "Sending the floor plan now.",
		msgs: [
			{
				mine: false,
				text: "Sending the floor plan now. Let me know if you would like the unit above as well.",
			},
		],
	},
	{
		id: 4,
		name: "Eric Nsengimana",
		sub: "Highland Property",
		time: "12 Aug",
		prop: "Kinigi Hill Plot",
		preview: "The survey is complete and the title matches.",
		msgs: [
			{
				mine: false,
				text: "The survey is complete and the title matches the owner's name. I can walk the boundary with you.",
			},
		],
	},
];

export const THREADS: Thread[] = RAW.map((t) => ({ ...t, id: String(t.id) }));
/* threads with a new answer */
export const UNREAD = ["1", "3"];
