import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	typedRoutes: true,
	reactCompiler: true,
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
