/* The plans and what they include. While Admin settings "Charge for plans" is off (the launch), the
   dashboard shows these limits without enforcing them, and nobody is asked to pay for a plan. */
export const PLANS = {
	agent: { name: "Agent plan", price: 20_000, homes: 20, requests: 10 },
	/** the price is for each active agent */
	agency: { name: "Agency plan", pricePerAgent: 20_000, agents: 10, homes: 100 },
} as const;

/** a home shows first in search for this long once its payment is marked paid */
export const PROMOTE = { price: 10_000, days: 7 } as const;

export const PAY_METHODS = ["mtn", "airtel", "bank"] as const;
export type PayMethod = (typeof PAY_METHODS)[number];
