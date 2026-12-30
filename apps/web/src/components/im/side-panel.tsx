"use client";
import { X } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useModal } from "./dialog";

/* A panel that slides in from the side. One at a time: a question replaces the open panel, never on top of it.
   Escape and the close button shut it; the page behind does not scroll. */
export function SidePanel({
	title,
	onClose,
	children,
	foot,
	width = 440,
	footApart,
	plain,
	flush,
	badge,
}: {
	title: string;
	/** a status next to the title (Admin) */
	badge?: ReactNode;
	onClose: () => void;
	children: ReactNode;
	foot?: ReactNode;
	width?: number;
	/** first and last button at the two ends of the bottom row */
	footApart?: boolean;
	/** the body spaces its own parts (dashboard panels) */
	plain?: boolean;
	/** no padding in the body: the rows reach the edges */
	flush?: boolean;
}) {
	const box = useModal(onClose);
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: a click on the dark layer closes; keyboards use Escape
		// biome-ignore lint/a11y/noStaticElementInteractions: see above
		<div
			className="kd-over"
			onClick={(e) => e.target === e.currentTarget && onClose()}
		>
			<div
				className="kd-drawer"
				style={{ width }}
				role="dialog"
				aria-modal="true"
				aria-label={title}
				tabIndex={-1}
				ref={box}
			>
				<div className="kd-dh">
					{badge ? (
						<div className="k-row">
							<h2 className="k-h3">{title}</h2>
							{badge}
						</div>
					) : (
						<h2 className="k-h3">{title}</h2>
					)}
					<button
						type="button"
						className="kd-icon"
						aria-label="Close"
						onClick={onClose}
					>
						<X className="ic" size={20} />
					</button>
				</div>
				<div
					className={plain || flush ? "kd-db" : "kd-db w-stack"}
					style={flush ? { padding: 0 } : undefined}
				>
					{children}
				</div>
				{foot && (
					<div
						className="kd-df"
						style={footApart ? { justifyContent: "space-between" } : undefined}
					>
						{foot}
					</div>
				)}
			</div>
		</div>
	);
}
