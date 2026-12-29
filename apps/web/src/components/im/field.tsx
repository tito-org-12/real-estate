import type { ReactNode } from "react";

/* label, field, and an error under it; no other line under a field */
export function Field({
	id,
	label,
	error,
	children,
	tip,
}: {
	id: string;
	label: string;
	error?: string;
	children: ReactNode;
	tip?: ReactNode;
}) {
	return (
		<div style={{ position: "relative" }}>
			<label className="k-label" htmlFor={id}>
				{label}
			</label>
			{tip}
			{children}
			{error && (
				<span className="k-err" id={`${id}-err`} role="alert">
					{error}
				</span>
			)}
		</div>
	);
}
