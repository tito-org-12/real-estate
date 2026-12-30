/* Where homes are. The public sees a point moved 200 to 400 m from the real one. It is moved once and
   stored: moving it on every request would let someone average many answers and find the house. */

/** Rwanda with a little room around it */
export const RWANDA = { south: -2.9, north: -1.0, west: 28.8, east: 30.95 };

export const inRwanda = (lat: number, lng: number) =>
	lat >= RWANDA.south &&
	lat <= RWANDA.north &&
	lng >= RWANDA.west &&
	lng <= RWANDA.east;

export function blur(lat: number, lng: number) {
	const metres = 200 + Math.random() * 200;
	const angle = Math.random() * 2 * Math.PI;
	const dLat = (metres * Math.cos(angle)) / 111_320;
	const dLng =
		(metres * Math.sin(angle)) / (111_320 * Math.cos((lat * Math.PI) / 180));
	return { publicLat: lat + dLat, publicLng: lng + dLng };
}
