"use client";
import { X } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useRef } from "react";

/** focus the box, close on Escape, stop the page behind from scrolling, give focus back on close */
export function useModal(onClose: () => void) {
	const box = useRef<HTMLDivElement>(null);
	const close = useRef(onClose);
	close.current = onClose;
	useEffect(() => {
		const before = document.activeElement as HTMLElement | null;
		document.body.style.overflow = "hidden";
		box.current?.focus();
		const k = (e: KeyboardEvent) => e.key === "Escape" && close.current();
		document.addEventListener("keydown", k);
		return () => {
			document.body.style.overflow = "";
			document.removeEventListener("keydown", k);
			before?.focus?.();
		};
	}, []);
	return box;
}

/* a question in the middle of the screen (Book a visit, Report this home); Escape closes it */
export function Dialog({
	title,
	label,
	onClose,
	width = 560,
	children,
}: {
	title: string;
	label?: string;
	onClose: () => void;
	width?: number;
	children: ReactNode;
}) {
	const box = useModal(onClose);
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: a click on the dark layer closes; keyboards use Escape
		// biome-ignore lint/a11y/noStaticElementInteractions: see above
		<div
			className="kd-over mid"
			onClick={(e) => e.target === e.currentTarget && onClose()}
		>
			<div
				className="kd-dialog"
				style={{ width }}
				role="dialog"
				aria-modal="true"
				aria-label={label ?? title}
				tabIndex={-1}
				ref={box}
			>
				<div className="w-dlg">
					<h2 className="k-h2">{title}</h2>
					<button
						type="button"
						className="kd-icon"
						aria-label="Close"
						onClick={onClose}
					>
						<X className="ic" size={20} />
					</button>
				</div>
				{children}
			</div>
		</div>
	);
}
