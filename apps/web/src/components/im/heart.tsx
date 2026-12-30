"use client";
import { Heart as HeartIcon } from "@phosphor-icons/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useSavedIds } from "@/data/hooks";
import { store, useStore } from "@/data/store";

/* black on every page, red when the home is saved or the mouse is over it */
export function Heart({
	id,
	title,
	className = "k-heart",
}: {
	id: string;
	title: string;
	className?: string;
}) {
	const router = useRouter();
	const user = useStore((s) => s.user);
	const on = (useSavedIds().data ?? []).includes(id);
	return (
		<button
			type="button"
			className={className + (on ? "on" : "")}
			aria-label={(on ? "Remove " : "Save ") + title}
			aria-pressed={on}
			onClick={(e) => {
				e.stopPropagation();
				if (!user) return needSignIn((h) => router.push(h), `/homes/${id}`);
				void store.toggleSave(id, title, () => router.push("/saved"));
			}}
		>
			<HeartIcon className="ic" size={20} weight={on ? "fill" : "regular"} />
		</button>
	);
}

/** signed-out people sign in first, then go back where they were */
export function needSignIn(push: (href: Route) => void, back: string) {
	store.say("Sign in to continue.");
	push(`/sign-in?next=${encodeURIComponent(back)}` as Route);
}
