import type { Metadata } from "next";
import { Archivo, EB_Garamond, Inter } from "next/font/google";

import "../index.css";
import Providers from "@/components/providers";

/* Inter for the website, EB Garamond only for its titles, Archivo for the dashboards (see styles/imitungo*.css) */
const inter = Inter({
	variable: "--font-inter",
	subsets: ["latin"],
	weight: ["400", "500", "600", "700"],
});
const garamond = EB_Garamond({
	variable: "--font-garamond",
	subsets: ["latin"],
	weight: ["500"],
});
const archivo = Archivo({
	variable: "--font-archivo",
	subsets: ["latin"],
	weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
	title: { default: "Imitungo Market", template: "%s | Imitungo Market" },
	description: "Homes and land for sale and to rent in Rwanda.",
};

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html
			lang="en"
			className={`${inter.variable} ${garamond.variable} ${archivo.variable}`}
			suppressHydrationWarning
		>
			<body>
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}
