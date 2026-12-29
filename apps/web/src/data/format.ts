import type { Home, HomeType } from "./types";

export const rwf = (n: number) =>
	`Rwf ${Math.round(n).toLocaleString("en-US")}`;

export const per = (h: Pick<Home, "deal">) =>
	h.deal === "Rent" ? " a month" : "";

export const priceText = (h: Pick<Home, "deal" | "amount">) =>
	rwf(h.amount) + per(h);

/** 2.1B, 650M, 900K */
export const short = (n: number) =>
	n >= 1e9
		? `${+(n / 1e9).toFixed(1)}B`
		: n >= 1e6
			? `${+(n / 1e6).toFixed(1)}M`
			: `${Math.round(n / 1e3)}K`;

export const sizeText = (m2: number) =>
	m2 >= 10000 ? `${m2 / 10000} ha` : `${m2} m²`;

export const sector = (h: Pick<Home, "place">) => h.place.split(", ")[0];
export const district = (h: Pick<Home, "place">) => h.place.split(", ")[1];

export const initials = (name: string) =>
	name
		.split(" ")
		.map((x) => x[0])
		.slice(0, 2)
		.join("");

export const photo = (name: string) => `/photos/${name}.jpg`;

export const TYPE_WORD: Record<HomeType, string> = {
	Houses: "House",
	Apartments: "Apartment",
	Commercial: "Commercial",
	Land: "Land",
};
