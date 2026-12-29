import type { Agent } from "../types";

export const AGENTS: Agent[] = [
	{
		name: "Aline Kayitesi",
		agency: "Ridge & Co. Properties",
		spec: "Houses",
		city: "Kigali",
		areas: "Nyarutarama, Kacyiru, Gacuriro",
		years: 7,
		langs: "Kinyarwanda, English, French",
		phone: "+250 788 000 201",
		about:
			"I help families buy and rent houses in the north of Kigali. I visit every home myself before I show it.",
	},
	{
		name: "Daniel Mugisha",
		agency: "Meridian Estates",
		spec: "Commercial",
		city: "Kigali",
		areas: "Kiyovu, Kimihurura",
		years: 11,
		langs: "Kinyarwanda, English",
		phone: "+250 788 000 305",
		about: "Offices and shops for businesses of every size.",
	},
	{
		name: "Sarah Uwase",
		agency: "Uwase & Partners",
		spec: "Apartments",
		city: "Kigali",
		areas: "Kiyovu, Remera",
		years: 5,
		langs: "Kinyarwanda, English, French",
		phone: "+250 788 000 307",
		about: "Apartments in and around the city centre, for rent and for sale.",
	},
	{
		name: "Eric Nsengimana",
		agency: "Highland Property",
		spec: "Land",
		city: "Musanze",
		areas: "Musanze, Bugesera",
		years: 9,
		langs: "Kinyarwanda, English",
		phone: "+250 788 000 306",
		about:
			"Land in the north and in Bugesera. We look at the land title together before you pay.",
	},
	{
		name: "Clarisse Ingabire",
		agency: "Ridge & Co. Properties",
		spec: "Houses",
		city: "Kigali",
		areas: "Kimihurura, Kimironko",
		years: 6,
		langs: "Kinyarwanda, English",
		phone: "+250 788 000 202",
		about: "I work with larger houses and long rentals.",
	},
	{
		name: "Patrick Habimana",
		agency: "Kivu Realty",
		spec: "Houses",
		city: "Rubavu",
		areas: "Gisenyi, Rubavu",
		years: 8,
		langs: "Kinyarwanda, French, English",
		phone: "+250 788 000 308",
		about: "Homes close to the lake in Rubavu.",
	},
	{
		name: "Josiane Umutoni",
		agency: "Meridian Estates",
		spec: "Apartments",
		city: "Kigali",
		areas: "Gikondo, Kacyiru",
		years: 4,
		langs: "Kinyarwanda, English",
		phone: "+250 788 000 304",
		about: "I like working with people who are buying their first home.",
	},
	{
		name: "Thomas Rwema",
		agency: "Independent",
		spec: "Commercial",
		city: "Nationwide",
		areas: "All districts",
		years: 14,
		langs: "Kinyarwanda, English, Swahili",
		phone: "+250 788 000 309",
		about: "Shops, offices and storage in every province.",
	},
];

/* the agent's address, e.g. /agents/aline-kayitesi */
export const agentSlug = (name: string) =>
	name
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z]+/g, "-");
