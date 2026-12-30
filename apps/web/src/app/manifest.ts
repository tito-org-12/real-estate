import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: "Imitungo Market",
		short_name: "I Market",
		description: "Homes and land for sale and to rent in Rwanda.",
		start_url: "/",
		display: "standalone",
		background_color: "#ffffff",
		theme_color: "#1f3f7a",
		icons: [
			{
				src: "/favicon/web-app-manifest-192x192.png",
				sizes: "192x192",
				type: "image/png",
			},
			{
				src: "/favicon/web-app-manifest-512x512.png",
				sizes: "512x512",
				type: "image/png",
			},
		],
	};
}
