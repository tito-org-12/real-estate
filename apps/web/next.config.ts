import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	typedRoutes: true,
	reactCompiler: true,
	/* home photos come from Cloudinary (src/data/format.ts photo()) */
	images: {
		remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
	},
	/* sign-in and the API answer on this website's own address, so the cookie belongs to it */
	async rewrites() {
		const server = (process.env.SERVER_URL || "http://localhost:3000").replace(/\/$/, "");
		return [
			{ source: "/api/auth/:path*", destination: `${server}/api/auth/:path*` },
			{ source: "/rpc/:path*", destination: `${server}/rpc/:path*` },
		];
	},
	/* old addresses from the Kigali Homes site keep working */
	async redirects() {
		return [
			{
				source: "/listings/create",
				destination: "/list-your-home",
				permanent: true,
			},
			{ source: "/listings/:id", destination: "/homes/:id", permanent: true },
			{ source: "/listings", destination: "/search", permanent: true },
			// agents now have names in their address, so an old agent link opens the list
			{ source: "/advertisers/:id", destination: "/agents", permanent: true },
			{ source: "/advertisers", destination: "/agents", permanent: true },
			{ source: "/login", destination: "/sign-in", permanent: true },
			{ source: "/success", destination: "/sent", permanent: true },
			{
				source: "/dashboard/inbox",
				destination: "/dashboard/messages",
				permanent: true,
			},
			{
				source: "/dashboard/profile",
				destination: "/dashboard/settings",
				permanent: true,
			},
		];
	},
};

export default nextConfig;
