import type { Metadata } from "next";
import { Cars } from "@/components/site/pages/cars";

export const metadata: Metadata = { title: "Cars" };

export default function Page() {
	return <Cars />;
}
