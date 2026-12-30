"use client";
/* The only door from pages to data. Each query calls the API (utils/orpc.ts) and turns the rows into
   the design's shapes (from-api.ts). Only the help text (help.ts) is written in code. */
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { client } from "@/utils/orpc";
import { agentFromApi, apiFilters, DEAL_FROM, guideFromApi, homeFromApi, requestFromApi } from "./from-api";
import { FAQ } from "./help";
import { useStore } from "./store";
import type { Deal, Filters, Guide, Home } from "./types";

export const PAGE_SIZE = 24;

const isNotFound = (e: unknown) => (e as { status?: number }).status === 404;

export { apiFilters };

/** search results, a page at a time ("Show more") */
export const useHomes = (f: Filters) =>
	useInfiniteQuery({
		queryKey: ["homes", f],
		initialPageParam: 1,
		queryFn: async ({ pageParam }) => {
			const r = await client.homes.search({
				...apiFilters(f),
				sort: f.sort,
				page: pageParam,
				pageSize: PAGE_SIZE,
			});
			return { total: r.total, page: r.page, homes: r.items.map(homeFromApi) };
		},
		getNextPageParam: (last) =>
			last.page * PAGE_SIZE < last.total ? last.page + 1 : undefined,
		placeholderData: (prev) => prev,
	});

/** the newest live homes (home page) */
export const useNewHomes = (n = 8) =>
	useQuery({
		queryKey: ["homes-new", n],
		queryFn: async () => {
			const [sale, rent] = await Promise.all(
				(["Buy", "Rent"] as const).map((deal) =>
					client.homes.search({ deal: DEAL_FROM[deal], sort: "new", page: 1, pageSize: n }),
				),
			);
			return [...(sale?.items ?? []), ...(rent?.items ?? [])]
				.sort((a, b) => String(b.liveAt ?? "").localeCompare(String(a.liveAt ?? "")))
				.slice(0, n)
				.map(homeFromApi);
		},
	});

export const useHomesById = (ids: string[]) =>
	useQuery({
		queryKey: ["homes-by-id", ids],
		enabled: ids.length > 0,
		queryFn: async () => {
			const rows = (await client.homes.byIds({ ids })).map(homeFromApi);
			// in the order asked for
			return ids
				.map((id) => rows.find((h) => h.id === id))
				.filter((h): h is Home => !!h);
		},
	});

export const useHome = (id: string, initial?: Home) =>
	useQuery({
		queryKey: ["home", id],
		enabled: !!id,
		initialData: initial,
		queryFn: async () => {
			try {
				return homeFromApi(await client.homes.get({ id }));
			} catch (e) {
				if ((e as { status?: number }).status === 404) return null;
				throw e;
			}
		},
	});

/** live homes like this one in the same district */
export const useNearby = (id: string) =>
	useQuery({
		queryKey: ["home-nearby", id],
		queryFn: async () => (await client.homes.nearby({ id })).map(homeFromApi),
	});

/** places for the search suggestions: districts first, then sectors with the most homes for this deal */
export const usePlaces = (deal: Deal) =>
	useQuery({
		queryKey: ["places", deal],
		staleTime: 5 * 60_000,
		queryFn: async () => {
			const r = await client.homes.places({ deal: DEAL_FROM[deal] });
			return [
				...r.districts.map((d) => ({ t: d.name, d: "District", k: d.n })),
				...r.sectors.map((x) => ({ t: x.name, d: `In ${x.district}`, k: x.n })),
			];
		},
	});

/** homes whose name matches what people type */
export const useNamed = (deal: Deal, text: string) =>
	useQuery({
		queryKey: ["named", deal, text.trim().toLowerCase()],
		enabled: text.trim().length >= 2,
		queryFn: async () =>
			(
				await client.homes.search({
					deal: DEAL_FROM[deal],
					text: text.trim(),
					sort: "new",
					page: 1,
					pageSize: 3,
				})
			).items.map(homeFromApi),
	});

/** the ids of my saved homes (empty when signed out) */
export const useSavedIds = () => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["saved-ids"],
		enabled: user,
		queryFn: () => client.saved.ids(),
	});
};

export const useSaved = () => useHomesById(useSavedIds().data ?? []);

/** the website's rules from Admin settings: closed for repairs, agents per owner request, hours to
    answer, whether agents give their ID. Kept 1 minute, as on the server */
const SITE_START = { closed: false, maxAgents: 3, replyHours: 48, needId: true };
export const useSiteStatus = () =>
	useQuery({
		queryKey: ["site-status"],
		staleTime: 60_000,
		refetchInterval: 60_000,
		queryFn: () => client.site.status(),
		placeholderData: SITE_START,
	});
export const useSite = () => useSiteStatus().data ?? SITE_START;

/** my saved searches */
export const useSearches = () => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["searches"],
		enabled: user,
		queryFn: () => client.searches.list(),
	});
};

/** homes from the last 7 days that match my saved searches; empty without saved searches */
export const useMatches = () => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["search-matches"],
		enabled: user,
		staleTime: 60_000,
		queryFn: async () => (await client.searches.matches()).map(homeFromApi),
	});
};

/** the bell: my newest notifications and how many are unread */
export const useNotes = (open: boolean) => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["notes"],
		enabled: user && open,
		queryFn: () => client.notifications.list(),
	});
};
export const useUnreadNotes = () => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["notes-unread"],
		enabled: user,
		refetchInterval: 60_000,
		queryFn: async () => (await client.notifications.unread()).count,
	});
};

/** approved agents; the page filters the list it has (at most 200) */
export const useAgents = () =>
	useQuery({
		queryKey: ["agents"],
		staleTime: 60_000,
		queryFn: async () => (await client.agents.list({ text: "" })).map(agentFromApi),
	});

/** one approved agent and their live homes; null when there is none at this address */
export const useAgent = (slug: string) =>
	useQuery({
		queryKey: ["agent", slug],
		enabled: !!slug,
		queryFn: async () => {
			try {
				const r = await client.agents.get({ slug });
				return { agent: agentFromApi(r.agent), homes: r.homes.map(homeFromApi) };
			} catch (e) {
				if (isNotFound(e)) return null;
				throw e;
			}
		},
	});

/** published guides; the guide pages pass what the server loaded */
export const useGuides = (initial?: Guide[]) =>
	useQuery({
		queryKey: ["guides"],
		staleTime: 5 * 60_000,
		initialData: initial,
		queryFn: async () => (await client.guides.list()).map(guideFromApi),
	});

/** one published guide; null when there is none at this address */
export const useGuide = (slug: string, initial?: Guide) =>
	useQuery({
		queryKey: ["guide", slug],
		staleTime: 5 * 60_000,
		initialData: initial,
		queryFn: async () => {
			try {
				return guideFromApi(await client.guides.get({ slug }));
			} catch (e) {
				if (isNotFound(e)) return null;
				throw e;
			}
		},
	});

export const useFaq = () =>
	useQuery({ queryKey: ["faq"], queryFn: async () => FAQ });

/* Messages and visits. An open conversation asks for news every 10 seconds, the rest every minute. */

/** my conversations, newest first */
export const useTalks = () => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["talks"],
		enabled: user,
		refetchInterval: 60_000,
		queryFn: () => client.talk.list(),
	});
};

/** the messages of one conversation; reading them marks them read */
export const useThread = (id: string) =>
	useQuery({
		queryKey: ["thread", id],
		enabled: !!id,
		refetchInterval: 10_000,
		queryFn: () => client.talk.thread({ id }),
	});

/** conversations with something I have not read (the menu badge) */
export const useUnread = () => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["talks-unread"],
		enabled: user,
		refetchInterval: 60_000,
		queryFn: async () => (await client.talk.unread()).count,
	});
};

/** my visits, as the visitor and as the host */
export const useVisits = () => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["visits"],
		enabled: user,
		refetchInterval: 60_000,
		queryFn: () => client.visits.list(),
	});
};

/** times already confirmed for a home, so the visit form can grey them out */
export const useBusy = (homeId: string, on: boolean) =>
	useQuery({
		queryKey: ["visits-busy", homeId],
		enabled: on,
		queryFn: async () => (await client.visits.busy({ homeId })).map((d) => new Date(d).getTime()),
	});

/** my latest request to agents ("Ask an agent"); null if none */
export const useOwnerRequest = () => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["owner-request"],
		enabled: user,
		refetchInterval: 60_000,
		queryFn: async () => {
			const r = await client.ownerRequests.mine();
			return r ? requestFromApi(r) : null;
		},
	});
};
