import type { Metadata } from "next";
import { SavedHomes } from "@/components/dash/pages/saved";

export const metadata: Metadata = { title: "Saved homes" };

export default function Page() {
	return <SavedHomes />;
}
