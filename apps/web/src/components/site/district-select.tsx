import { PROVINCES } from "@/lib/districts";

export function DistrictOptions() {
	return (
		<>
			<option value="">Choose a district</option>
			{PROVINCES.map(([p, list]) => (
				<optgroup key={p} label={p}>
					{list.map((d) => (
						<option key={d}>{d}</option>
					))}
				</optgroup>
			))}
		</>
	);
}
