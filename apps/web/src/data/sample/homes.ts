/* Sample homes from the Claude Design export. Photos are free examples from Unsplash. Replace at integration. */
import { toLatLng } from "../geo";
import type { Home } from "../types";

/* map pins, in map/rwanda.svg units (2000 x 1769). Pins show the area, not the house. */
export const AT: Record<string, [number, number]> = {
	Nyarutarama: [1220, 872],
	Kimihurura: [1206, 893],
	Kacyiru: [1198, 877],
	Kimironko: [1241, 878],
	Kiyovu: [1187, 892],
	Gikondo: [1197, 912],
	Gacuriro: [1217, 861],
	Remera: [1223, 887],
	Gisenyi: [405.0, 635.1],
	Kinigi: [685.5, 390.4],
	Nyamata: [1215.4, 1076.9],
};

const COVER: Record<number, string> = {
	1: "villa",
	2: "valley",
	3: "lake",
	4: "terrace",
	5: "open",
	6: "openplan",
	7: "office",
	8: "shop",
	9: "volcano",
	10: "hills",
	11: "court",
	12: "living",
	13: "lounge",
	14: "estate",
};
const INSIDE = [
	["living", "kitchen", "bedroom", "bathroom"],
	["openplan", "kitchen3", "bed2", "bath2"],
	["lounge", "kitchen2", "bedroom", "bath2"],
	["corner", "kitchen", "bed2", "bathroom"],
	["sofa", "kitchen3", "bedroom", "bath2"],
];
const SELLER: Record<number, string> = {
	2: "Clarisse Ingabire",
	14: "Clarisse Ingabire",
	6: "Josiane Umutoni",
	3: "Patrick Habimana",
	5: "Sarah Uwase",
	7: "Daniel Mugisha",
	8: "Daniel Mugisha",
	9: "Eric Nsengimana",
	10: "Eric Nsengimana",
	12: "Sarah Uwase",
};

type Raw = Omit<Home, "photos" | "x" | "y" | "lat" | "lng" | "agent">;
const RAW: Raw[] = [
	{
		id: 1,
		title: "Hillside Villa",
		place: "Nyarutarama, Gasabo",
		deal: "Buy",
		amount: 2100000000,
		beds: 5,
		baths: 4,
		m2: 620,
		type: "Houses",
		label: "villa exterior",
		checked: true,
		garden: true,
	},
	{
		id: 2,
		title: "Valley House",
		place: "Kimihurura, Gasabo",
		deal: "Buy",
		amount: 1950000000,
		beds: 6,
		baths: 5,
		m2: 810,
		type: "Houses",
		label: "modern facade",
		garden: true,
	},
	{
		id: 3,
		title: "Lakefront Retreat",
		place: "Gisenyi, Rubavu",
		deal: "Buy",
		amount: 1420000000,
		beds: 4,
		baths: 3,
		m2: 430,
		type: "Houses",
		label: "lake house",
		checked: true,
		garden: true,
	},
	{
		id: 13,
		title: "Acacia Flat 3B",
		place: "Kacyiru, Gasabo",
		deal: "Rent",
		amount: 900000,
		deposit: 1800000,
		beds: 2,
		baths: 2,
		m2: 95,
		type: "Apartments",
		label: "living room",
		furnished: true,
	},
	{
		id: 14,
		title: "Family house in Kimironko",
		place: "Kimironko, Gasabo",
		deal: "Rent",
		amount: 650000,
		deposit: 1300000,
		beds: 3,
		baths: 2,
		m2: 160,
		type: "Houses",
		label: "front garden",
		garden: true,
	},
	{
		id: 4,
		title: "Kacyiru Garden Penthouse",
		place: "Kacyiru, Gasabo",
		deal: "Buy",
		amount: 1040000000,
		beds: 3,
		baths: 3,
		m2: 280,
		type: "Apartments",
		label: "terrace view",
	},
	{
		id: 5,
		title: "Rosewood Residences 12B",
		place: "Kiyovu, Nyarugenge",
		deal: "Rent",
		amount: 1800000,
		deposit: 3600000,
		beds: 2,
		baths: 2,
		m2: 140,
		type: "Apartments",
		label: "living room",
		furnished: true,
	},
	{
		id: 6,
		title: "Station Lofts 04",
		place: "Gikondo, Kicukiro",
		deal: "Buy",
		amount: 385000000,
		beds: 2,
		baths: 1,
		m2: 110,
		type: "Apartments",
		label: "loft interior",
	},
	{
		id: 7,
		title: "Corner office on KN 4",
		place: "Kiyovu, Nyarugenge",
		deal: "Buy",
		amount: 1620000000,
		beds: 0,
		baths: 4,
		m2: 940,
		type: "Commercial",
		label: "office floor",
	},
	{
		id: 8,
		title: "Kimihurura shop unit",
		place: "Kimihurura, Gasabo",
		deal: "Rent",
		amount: 2400000,
		deposit: 4800000,
		beds: 0,
		baths: 1,
		m2: 120,
		type: "Commercial",
		label: "shop front",
	},
	{
		id: 9,
		title: "Kinigi Hill Plot",
		place: "Kinigi, Musanze",
		deal: "Buy",
		amount: 305000000,
		beds: 0,
		baths: 0,
		m2: 24000,
		type: "Land",
		label: "open land",
		checked: true,
	},
	{
		id: 10,
		title: "Ridge Development Parcel",
		place: "Nyamata, Bugesera",
		deal: "Buy",
		amount: 620000000,
		beds: 0,
		baths: 0,
		m2: 51000,
		type: "Land",
		label: "aerial parcel",
	},
	{
		id: 11,
		title: "Courtyard House",
		place: "Gacuriro, Gasabo",
		deal: "Buy",
		amount: 780000000,
		beds: 4,
		baths: 3,
		m2: 340,
		type: "Houses",
		label: "courtyard",
		checked: true,
		garden: true,
	},
	{
		id: 12,
		title: "Umuganda Apartments 7A",
		place: "Remera, Gasabo",
		deal: "Rent",
		amount: 850000,
		deposit: 1700000,
		beds: 3,
		baths: 2,
		m2: 125,
		type: "Apartments",
		label: "balcony",
	},
];

const photosOf = (p: Raw) => [
	...new Set(
		p.type === "Land"
			? [COVER[p.id], "roofs", "city", "skyline"]
			: p.type === "Commercial"
				? [COVER[p.id], "boardroom", "office", "skyline", "roofs"]
				: [COVER[p.id], ...INSIDE[p.id % 5]],
	),
];

export const HOMES: Home[] = RAW.map((p) => {
	const [ax, ay] = AT[p.place.split(", ")[0]];
	const x = ax + ((p.id % 3) - 1) * 1.6;
	const y = ay + (p.id % 2) * 1.4;
	const [lat, lng] = toLatLng(x, y);
	return {
		...p,
		photos: photosOf(p),
		x,
		y,
		lat,
		lng,
		agent: SELLER[p.id] ?? "Aline Kayitesi",
	};
});

/* the home page "New homes" row, in the design's order */
export const NEW_IDS = [11, 13, 1, 14, 3, 5, 4, 6];
/* the home on the top photo of the home page */
export const STAR_ID = 2;

/* highest price quick picks, per deal */
export const MAX: Record<"Buy" | "Rent", number[]> = {
	Buy: [400000000, 800000000, 1500000000],
	Rent: [700000, 1000000, 2000000],
};

/* one sample photo for each area. Use real photos of each place before people see the site. */
export const AREAS: [string, string][] = [
	["Gasabo", "estate"],
	["Kicukiro", "roofs"],
	["Nyarugenge", "skyline"],
	["Musanze", "volcano"],
	["Rubavu", "hills"],
	["Bugesera", "city"],
];
export const KIGALI = ["Gasabo", "Kicukiro", "Nyarugenge"];
