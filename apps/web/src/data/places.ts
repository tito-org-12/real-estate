/* Fixed lists the website uses: places, and the price shortcuts in the search. */

/* highest price quick picks, per deal */
export const MAX: Record<"Buy" | "Rent", number[]> = {
	Buy: [400000000, 800000000, 1500000000],
	Rent: [700000, 1000000, 2000000],
};

/* one photo for each area (public/photos). Use real photos of each place before launch. */
export const AREAS: [string, string][] = [
	["Gasabo", "estate"],
	["Kicukiro", "roofs"],
	["Nyarugenge", "skyline"],
	["Musanze", "volcano"],
	["Rubavu", "hills"],
	["Bugesera", "city"],
];

export const KIGALI = ["Gasabo", "Kicukiro", "Nyarugenge"];
