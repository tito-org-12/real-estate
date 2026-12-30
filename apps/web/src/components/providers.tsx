"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toast } from "@/components/im/toast";
import { useEffect } from "react";
import { store } from "@/data/store";
import { authClient } from "@/lib/auth-client";
import { onProblem, queryClient } from "@/utils/orpc";

onProblem((text, retry) => store.say(text, "Try again", retry));
import { ThemeProvider } from "./theme-provider";

export default function Providers({ children }: { children: React.ReactNode }) {
	return (
		<ThemeProvider
			attribute="class"
			defaultTheme="system"
			enableSystem
			disableTransitionOnChange
		>
			<QueryClientProvider client={queryClient}>
				<SessionSync />
				{children}
				<Toast />
				<ReactQueryDevtools buttonPosition="bottom-left" />
			</QueryClientProvider>
		</ThemeProvider>
	);
}

/** keeps the website's "signed in" in step with the real session */
function SessionSync() {
	const { data, isPending } = authClient.useSession();
	const signedIn = !!data?.user;
	useEffect(() => {
		if (isPending) return;
		if (signedIn) store.signIn();
		else store.signOut();
	}, [signedIn, isPending]);
	return null;
}
