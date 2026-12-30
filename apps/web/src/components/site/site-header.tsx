"use client";
import {
	Bell,
	ChatCircleText,
	Handshake,
	Heart,
	List,
	SignOut,
	User,
	UserCircle,
	X,
} from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/im/logo";
import { useSavedIds, useUnread, useOwnerRequest } from "@/data/hooks";
import { store, useStore } from "@/data/store";
import { authClient } from "@/lib/auth-client";
import { readFilters } from "@/lib/link-state";
import { useScrolled, useSmall } from "@/lib/use-screen";
import { queryClient } from "@/utils/orpc";
import { KINDS, kindHref } from "./nav";

const cur = (on: boolean) => (on ? ("page" as const) : undefined);

export function SiteHeader() {
	const path = usePathname();
	const q = useSearchParams();
	const router = useRouter();
	const small = useSmall();
	const down = useScrolled();
	const user = useStore((s) => s.user);
	const saved = (useSavedIds().data ?? []).length;
	const unread = useUnread().data ?? 0;
	const ownerSent = !!useOwnerRequest().data;
	const [open, setOpen] = useState(false);
	const [menu, setMenu] = useState(false);

	// a new page closes the menus
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs when the page changes
	useEffect(() => {
		setOpen(false);
		setMenu(false);
	}, [path]);
	useEffect(() => {
		const k = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				setOpen(false);
				setMenu(false);
			}
		};
		document.addEventListener("keydown", k);
		return () => document.removeEventListener("keydown", k);
	}, []);

	const home = path === "/";
	const search = path === "/search";
	const over = home && !down && !(open && small);
	const f = search ? readFilters(q) : undefined;
	const ownerHref = (
		ownerSent ? "/ask-an-agent/request" : "/ask-an-agent"
	) as Route;
	const ownerWord = ownerSent ? "My agent request" : "Ask an agent";
	/** Saved and Messages ask signed-out people to sign in first */
	const need = (href: Route) => (e: React.MouseEvent) => {
		if (user) return;
		e.preventDefault();
		store.say("Sign in to continue.");
		router.push(`/sign-in?next=${encodeURIComponent(href)}` as Route);
	};
	const signOut = () => {
		void authClient.signOut();
		store.signOut();
		queryClient.clear();
		setMenu(false);
		setOpen(false);
		router.push("/");
		store.say("You are signed out.");
	};
	const agentsOn = path.startsWith("/agents") || path === "/become-an-agent";

	return (
		<>
			<header className={`w-nav ${search ? "full" : ""} ${over ? "over" : ""}`}>
				<div className="w">
					<Link
						href="/"
						className="t-logo w-logo"
						aria-label="Imitungo Market, home page"
					>
						<LogoMark />
					</Link>
					<div style={{ flex: 1 }} />
					{!small && (
						<nav className="w-links" aria-label="Main">
							<Link href="/agents" aria-current={cur(agentsOn)}>
								Agents
							</Link>
						</nav>
					)}
					<Link
						href="/saved"
						className="k-ib p-word"
						aria-label="Saved homes"
						onClick={need("/saved")}
					>
						<Heart className="ic" size={22} />
						<b>Saved</b>
						{user && saved > 0 && <span className="w-dot">{saved}</span>}
					</Link>
					{user && (
						<Link
							href="/messages"
							className="k-ib p-word"
							aria-label="Messages"
						>
							<ChatCircleText className="ic" size={22} />
							<b>Messages</b>
							{unread > 0 && <span className="w-dot">{unread}</span>}
						</Link>
					)}
					{!small && (
						<>
							{user ? (
								<div className="w-pop">
									<button
										type="button"
										className="k-ib p-word"
										aria-label="My account"
										aria-expanded={menu}
										onClick={() => setMenu(!menu)}
									>
										<UserCircle className="ic" size={24} />
										<b>Account</b>
									</button>
									{menu && (
										<>
											{/* biome-ignore lint/a11y/noStaticElementInteractions: the clear layer closes the menu on a click outside; Escape does the same for keyboards */}
											{/* biome-ignore lint/a11y/useKeyWithClickEvents: see above */}
											<div className="w-shut" onClick={() => setMenu(false)} />
											<div className="w-menu">
												<Link href="/dashboard">
													<User className="ic" size={20} />
													My account
												</Link>
												<Link href="/saved">
													<Heart className="ic" size={20} />
													Saved homes
												</Link>
												<Link href="/saved?tab=for-you">
													<Bell className="ic" size={20} />
													New homes for you
												</Link>
												<Link href={ownerHref}>
													<Handshake className="ic" size={20} />
													{ownerWord}
												</Link>
												<hr />
												<button type="button" onClick={signOut}>
													<SignOut className="ic" size={20} />
													Sign out
												</button>
											</div>
										</>
									)}
								</div>
							) : (
								<Link href="/sign-in" className="k-btn quiet">
									Sign in
								</Link>
							)}
							<Link
								href="/list-your-home"
								className="k-btn sec"
								style={{ marginLeft: 8 }}
							>
								List your home
							</Link>
						</>
					)}
					{small && (
						<button
							type="button"
							className="k-ib"
							aria-label="Menu"
							aria-expanded={open}
							onClick={() => setOpen(!open)}
						>
							{open ? (
								<X className="ic" size={24} />
							) : (
								<List className="ic" size={24} />
							)}
						</button>
					)}
				</div>
				{open && small && (
					<nav className="w-mob" aria-label="Main">
						{KINDS.map(([label, type]) => (
							<Link key={type} href={kindHref(type, f)}>
								{label}
							</Link>
						))}
						<Link href="/cars">Cars</Link>
						<Link href="/agents">Agents</Link>
						<Link href={ownerHref}>{ownerWord}</Link>
						<Link href="/value">What is a home worth?</Link>
						<Link href="/guides">Guides</Link>
						<Link href="/help">Help</Link>
						{user ? (
							<>
								<Link href="/dashboard">My account</Link>
								<button type="button" onClick={signOut}>
									Sign out
								</button>
							</>
						) : (
							<Link href="/sign-in">Sign in</Link>
						)}
						<Link href="/list-your-home" className="k-btn">
							List your home
						</Link>
					</nav>
				)}
			</header>
			{path !== "/sign-in" && (!small || home) && (
				<div
					className={`p-places ${search ? "full" : home && !(open && small) ? "over" : ""}`}
				>
					<div className="w">
						<nav aria-label="What you are looking for">
							{KINDS.map(([label, type]) => (
								<Link
									key={type}
									href={kindHref(type, f)}
									aria-current={cur(!!f && f.type === type)}
								>
									{label}
								</Link>
							))}
							<Link href="/cars" aria-current={cur(path === "/cars")}>
								Cars
							</Link>
						</nav>
						{!small && (
							<nav aria-label="Advice">
								<Link
									href="/guides"
									aria-current={cur(path.startsWith("/guides"))}
								>
									Guides
								</Link>
								<Link href="/help" aria-current={cur(path === "/help")}>
									Help
								</Link>
							</nav>
						)}
					</div>
				</div>
			)}
		</>
	);
}
