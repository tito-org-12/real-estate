/* Places on the real map. map/rwanda.svg is a plain longitude/latitude drawing of Rwanda
   (geoBoundaries), about 967 units to a degree both ways, so its units turn into degrees directly. */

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
