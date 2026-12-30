import { Question } from "@phosphor-icons/react/dist/ssr";

/* extra help, in the small question mark; shown on hover, focus or tap */
export function Tip({ text, inline }: { text: string; inline?: boolean }) {
	return (
		<span
			className={`k-tip ${inline ? "in" : ""}`}
			data-tip={text}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: the tip opens on focus, so keyboards can read it
			tabIndex={0}
			role="note"
			aria-label={text}
		>
			<Question className="ic" size={18} />
		</span>
	);
}
