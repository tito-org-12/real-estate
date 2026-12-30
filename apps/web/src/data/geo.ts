/* Places on the real map. map/rwanda.svg is a plain longitude/latitude drawing of Rwanda
   (geoBoundaries), about 967 units to a degree both ways, so its units turn into degrees directly. */
import { DISTRICTS, SECTORS } from "./map-names";

/** Rwanda, west-south and east-north corners, [lng, lat] */
export const RWANDA: [[number, number], [number, number]] = [
	[28.86, -2.84],
	[30.9, -1.05],
];

/** a point in map/rwanda.svg units to [lat, lng] */
export const toLatLng = (x: number, y: number): [number, number] => [
	-1.0474 - ((y - 16.2) / 1734.2) * 1.7924,
	28.8617 + ((x - 20.6) / 1969.9) * 2.0373,
];

/** [lat, lng] to a point in map/rwanda.svg units (the other way from toLatLng) */
export const toXY = (lat: number, lng: number): [number, number] => [
	20.6 + ((lng - 28.8617) / 2.0373) * 1969.9,
	16.2 + ((-1.0474 - lat) / 1.7924) * 1734.2,
];

/** a starting point for a place: the sector's centre when the map knows it, else the district's */
export function placePoint(district: string, sector: string): [number, number] | null {
	const s = sector.trim().toLowerCase();
	const hit =
		SECTORS.find(([n]) => n.toLowerCase() === s) ??
		DISTRICTS.find(([n]) => n.toLowerCase() === district.trim().toLowerCase());
	return hit ? toLatLng(hit[1], hit[2]) : null;
}
