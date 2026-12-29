import type { Metadata } from "next";
import { SavedSearches } from "@/components/dash/pages/saved";

export const metadata: Metadata = { title: "Saved searches" };

export default function Page() {
	return <SavedSearches />;
}
