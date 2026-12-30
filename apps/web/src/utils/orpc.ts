import type { AppRouterClient } from "@my-better-t-app/api/routers/index";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { QueryCache, QueryClient } from "@tanstack/react-query";

/** what to show a person when a call fails: our own words when the server gave them */
export function problem(error: unknown) {
	const e = error as { message?: string; status?: number; code?: string };
	if (e?.status === 401) return "Sign in first.";
	if (e?.status && e.status < 500 && e.message) return e.message;
	return "Something went wrong. Try again.";
}

/** how a failed call is shown; components/providers.tsx points it at the website's toast */
let say: (text: string, retry: () => void) => void = () => {};
export const onProblem = (fn: typeof say) => {
	say = fn;
};

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: 30_000,
			// a refused call (not found, not allowed) gives the same answer the next time
			retry: (n, error) => {
				const status = (error as { status?: number }).status;
				return n < 2 && !(status !== undefined && status < 500);
			},
		},
	},
	queryCache: new QueryCache({
		onError: (error, query) => {
			// a sign-in check that finds no one is not an error to show
			if ((error as { status?: number }).status === 401) return;
			if (typeof window !== "undefined") say(problem(error), () => void query.fetch());
		},
	}),
});

/* In the browser, calls go to this website's /rpc (next.config.ts passes them to the API server).
   On the website's server, they go straight to the API server, with the visitor's cookie. */
export const link = new RPCLink({
	url: () =>
		typeof window === "undefined"
			? `${process.env.SERVER_URL || "http://localhost:3000"}/rpc`
			: `${window.location.origin}/rpc`,
	headers: async () => {
		if (typeof window !== "undefined") return {};
		const { headers } = await import("next/headers");
		const h = await headers();
		const out: Record<string, string> = {};
		const cookie = h.get("cookie");
		if (cookie) out.cookie = cookie;
		const ip = h.get("x-forwarded-for");
		if (ip) out["x-forwarded-for"] = ip;
		return out;
	},
});

export const client: AppRouterClient = createORPCClient(link);

export const orpc = createTanstackQueryUtils(client);
