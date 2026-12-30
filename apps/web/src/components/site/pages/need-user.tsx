"use client";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { store, useStore } from "@/data/store";

/* pages for signed-in people: others sign in first and come back here */
export function NeedUser({ children }: { children: ReactNode }) {
	const user = useStore((s) => s.user);
	const router = useRouter();
	const path = usePathname();
	const q = useSearchParams().toString();
	useEffect(() => {
		if (user) return;
		store.say("Sign in to continue.");
		router.replace(
			`/sign-in?next=${encodeURIComponent(q ? `${path}?${q}` : path)}` as Route,
		);
	}, [user, router, path, q]);
	return user ? children : <div className="page" />;
}
