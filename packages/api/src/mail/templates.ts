/* The emails Imitungo Market sends after an action. Written when they are sent, in the person's language.
   A template may return null: the email is not needed any more (the message was already read).
   TODO(review): someone who writes Kinyarwanda well must check these texts before launch. */
import type { Db } from "@my-better-t-app/db";
import { conversations, messages } from "@my-better-t-app/db/schema";
import { eq } from "drizzle-orm";

export type MailKind =
	| "home_live"
	| "home_needs_changes"
	| "home_hidden"
	| "change_applied"
	| "change_rejected"
	| "enquiry_new"
	| "message_unread"
	| "visit_requested"
	| "visit_confirmed"
	| "visit_moved"
	| "visit_cancelled"
	| "agent_approved"
	| "agent_suspended"
	| "agent_rejected"
	| "team_invite"
	| "owner_request"
	| "owner_request_accepted"
	| "owner_request_chosen"
	| "search_match"
	| "price_drop"
	| "team_joined"
	| "staff_added"
	| "staff_invite"
	| "payment_reminder";

export type MailTo = {
	id: string;
	name: string;
	email: string;
	lang: "rw" | "en";
};
type Out = { subject: string; text: string } | null;

const site = () =>
	(process.env.SITE_URL || "http://localhost:3001").replace(/\/$/, "");
const s = (v: unknown) => (typeof v === "string" ? v : "");

/** Kigali time, e.g. "Thursday 3 September, 11:00" */
export const kigali = (iso: string, lang: "rw" | "en") => {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "";
	return d.toLocaleString(lang === "rw" ? "rw-RW" : "en-GB", {
		timeZone: "Africa/Kigali",
		weekday: "long",
		day: "numeric",
		month: "long",
		hour: "2-digit",
		minute: "2-digit",
	});
};

/** both languages, the person's own first */
const both = (to: MailTo, rw: string[], en: string[]) =>
	(to.lang === "rw"
		? [...rw, "", "—", "", ...en]
		: [...en, "", "—", "", ...rw]
	).join("\n");

const hello = (to: MailTo) => (to.name ? ` ${to.name.split(" ")[0]}` : "");

export async function render(
	db: Db,
	kind: string,
	data: Record<string, unknown>,
	to: MailTo,
): Promise<Out> {
	const home = s(data.homeTitle);
	const dash = `${site()}/dashboard`;
	const link = `${site()}/homes/${s(data.homeId)}`;
	switch (kind as MailKind) {
		case "home_live":
			return {
				subject: `${home}: ubu iragaragara | is now live`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `${home} ubu iragaragara kuri Imitungo Market.`, link],
					[`Hello${hello(to)},`, `${home} is now on Imitungo Market.`, link],
				),
			};
		case "home_needs_changes":
		case "change_rejected":
			return {
				subject: `${home}: hari ibyo guhindura | needs a change`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `Mbere y'uko ${home} igaragara, duhindurire ibi:`, s(data.reason), "", `${dash}/homes`],
					[`Hello${hello(to)},`, `Before ${home} can appear, please change this:`, s(data.reason), "", `${dash}/homes`],
				),
			};
		case "home_hidden":
			return {
				subject: `${home}: ntikigaragara | is hidden`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `Itsinda rya Imitungo Market ryahishe ${home}. Impamvu:`, s(data.reason), "", `Niba ufite ikibazo: ${site()}/help`],
					[`Hello${hello(to)},`, `The Imitungo Market team hid ${home}. The reason:`, s(data.reason), "", `If you have a question: ${site()}/help`],
				),
			};
		case "change_applied":
			return {
				subject: `${home}: impinduka zemejwe | your changes are live`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `Impinduka wakoze kuri ${home} ubu zigaragara.`, link],
					[`Hello${hello(to)},`, `Your changes to ${home} are now live.`, link],
				),
			};
		case "enquiry_new":
			return {
				subject: `Ubutumwa bushya: ${home} | New enquiry`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `${s(data.buyerName)} yabajije ibya ${home}.`, `${dash}/enquiries`],
					[`Hello${hello(to)},`, `${s(data.buyerName)} asked about ${home}.`, `${dash}/enquiries`],
				),
			};
		case "message_unread": {
			// not needed if the person has read the conversation since the message came
			const c = await db.query.conversations.findFirst({
				where: eq(conversations.id, s(data.conversationId)),
			});
			const m = await db.query.messages.findFirst({
				where: eq(messages.id, s(data.messageId)),
			});
			if (!c || !m) return null;
			const readAt = c.aId === to.id ? c.aReadAt : c.bReadAt;
			if (readAt && readAt >= m.createdAt) return null;
			const from = s(data.fromName);
			return {
				subject: `Ubutumwa bwa ${from} | Message from ${from}`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `${from} yakwandikiye${home ? ` ku bijyanye na ${home}` : ""}.`, `${dash}/messages`],
					[`Hello${hello(to)},`, `${from} wrote to you${home ? ` about ${home}` : ""}.`, `${dash}/messages`],
				),
			};
		}
		case "visit_requested":
			return {
				subject: `Gusura ${home} | Visit request`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `${s(data.buyerName)} arifuza gusura ${home}: ${kigali(s(data.startsAt), "rw")}.`, `${dash}/visits`],
					[`Hello${hello(to)},`, `${s(data.buyerName)} would like to visit ${home} on ${kigali(s(data.startsAt), "en")}.`, `${dash}/visits`],
				),
			};
		case "visit_confirmed":
		case "visit_moved": {
			const moved = kind === "visit_moved";
			return {
				subject: `${moved ? "Igihe cyahinduwe" : "Gusura byemejwe"}: ${home} | Visit ${moved ? "moved" : "confirmed"}`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `Gusura ${home}: ${kigali(s(data.startsAt), "rw")}.`, `${dash}/visits`],
					[`Hello${hello(to)},`, `Your visit to ${home}: ${kigali(s(data.startsAt), "en")}.`, `${dash}/visits`],
				),
			};
		}
		case "visit_cancelled":
			return {
				subject: `Gusura byahagaritswe: ${home} | Visit cancelled`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `Gusura ${home} (${kigali(s(data.startsAt), "rw")}) byahagaritswe.`],
					[`Hello${hello(to)},`, `The visit to ${home} on ${kigali(s(data.startsAt), "en")} was cancelled.`],
				),
			};
		case "agent_approved":
			return {
				subject: "Wemerewe kuba umukomisiyoneri | You are approved as an agent",
				text: both(
					to,
					[`Muraho${hello(to)},`, "Twagenzuye impapuro zawe. Ubu ugaragara mu bakomisiyoneri ba Imitungo Market.", `${site()}/agents/${s(data.slug)}`, "", `Shyira amazu yawe hano: ${site()}/list-your-home`],
					[`Hello${hello(to)},`, "We checked your papers. You now show among the agents on Imitungo Market.", `${site()}/agents/${s(data.slug)}`, "", `Add your homes here: ${site()}/list-your-home`],
				),
			};
		case "agent_suspended":
			return {
				subject: "Konti yawe y'umukomisiyoneri yahagaritswe | Your agent account is paused",
				text: both(
					to,
					[`Muraho${hello(to)},`, "Ntukigaragara mu bakomisiyoneri, kandi amazu washyizeho yakuweho.", s(data.reason), "", "Twandikire kuri hello@imitungomarket.com."],
					[`Hello${hello(to)},`, "You no longer show among the agents, and the homes you listed are hidden.", s(data.reason), "", "Write to hello@imitungomarket.com."],
				),
			};
		case "agent_rejected":
			return {
				subject: "Ubusabe bwawe ntibwemewe | Your agent application",
				text: both(
					to,
					[`Muraho${hello(to)},`, "Ntitwashoboye kwemeza ubusabe bwawe bwo kuba umukomisiyoneri.", s(data.reason), "", `Ushobora kongera gusaba: ${site()}/become-an-agent`],
					[`Hello${hello(to)},`, "We could not approve your agent application.", s(data.reason), "", `You can apply again: ${site()}/become-an-agent`],
				),
			};
		case "owner_request": {
			const sell = data.deal !== "rent";
			const hours = typeof data.hours === "number" ? data.hours : 48;
			return {
				subject: `${s(data.ref)}: nyir'inzu arabasaba ubufasha | An owner asks for your help`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `Nyir'inzu i ${s(data.place)} arashaka umukomisiyoneri wo ${sell ? "kuyigurisha" : "kuyikodesha"}.`, `Subiza mu masaha ${hours}:`, `${dash}/requests`],
					[`Hello${hello(to)},`, `An owner in ${s(data.place)} wants an agent to ${sell ? "sell" : "rent out"} their home.`, `Answer within ${hours} hours:`, `${dash}/requests`],
				),
			};
		}
		case "owner_request_accepted":
			return {
				subject: `${s(data.ref)}: ${s(data.agentName)} arashobora kugufasha | can help you`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `${s(data.agentName)} yemeye gufasha. Mwandikirane, hanyuma uhitemo umukomisiyoneri.`, `${site()}/ask-an-agent/request`],
					[`Hello${hello(to)},`, `${s(data.agentName)} accepted. Write to each other, then choose your agent.`, `${site()}/ask-an-agent/request`],
				),
			};
		case "owner_request_chosen":
			return {
				subject: `${s(data.ref)}: watoranyijwe | You were chosen`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `Nyir'inzu i ${s(data.place)} yaguhisemo.`, `${dash}/requests`],
					[`Hello${hello(to)},`, `The owner in ${s(data.place)} chose you as their agent.`, `${dash}/requests`],
				),
			};
		case "team_invite": {
			const link = `${site()}/join/${s(data.token)}`;
			return {
				subject: `${s(data.agencyName)}: ubutumire | You are invited to join`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `${s(data.fromName)} agutumiye kwinjira muri ${s(data.agencyName)} kuri Imitungo Market.`, link, "", "Iyi link ikora iminsi 7, rimwe gusa."],
					[`Hello${hello(to)},`, `${s(data.fromName)} invited you to join ${s(data.agencyName)} on Imitungo Market.`, link, "", "This link works for 7 days, once."],
				),
			};
		}
		case "search_match": {
			const list = Array.isArray(data.homes) ? (data.homes as { id?: unknown; title?: unknown; place?: unknown }[]) : [];
			const lines = list.map((h) => `- ${s(h.title)}, ${s(h.place)}: ${site()}/homes/${s(h.id)}`);
			const all = `${site()}/search${s(data.query) ? `?${s(data.query)}` : ""}`;
			const name = s(data.searchName);
			return {
				subject: `${name}: amazu mashya | New homes for your search`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `Amazu mashya ahuye n'ishakisha "${name}":`, ...lines, "", data.more ? `Andi: ${all}` : all, "", `Hindura cyangwa uhagarike: ${dash}/searches`],
					[`Hello${hello(to)},`, `New homes for your search "${name}":`, ...lines, "", data.more ? `More: ${all}` : all, "", `Change or stop these emails: ${dash}/searches`],
				),
			};
		}
		case "price_drop":
			return {
				subject: `${home}: igiciro cyagabanutse | Price drop`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `Inzu wabitse, ${home}, ubu igura ${s(data.price)}.`, link],
					[`Hello${hello(to)},`, `A home you saved, ${home}, now costs ${s(data.price)}.`, link],
				),
			};
		case "team_joined":
			return {
				subject: `${s(data.agencyName)}: ${s(data.memberName)} yinjiye | joined your team`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `${s(data.memberName)} yinjiye muri ${s(data.agencyName)}.`, `${dash}/team`],
					[`Hello${hello(to)},`, `${s(data.memberName)} joined ${s(data.agencyName)}.`, `${dash}/team`],
				),
			};
		case "staff_added":
		case "staff_invite": {
			const role = ROLE_WORD[s(data.role)] ?? s(data.role);
			const first = kind === "staff_invite" ? `${site()}/sign-in?next=/admin` : `${site()}/admin`;
			return {
				subject: `Imitungo Market: uri mu itsinda | You are on the team (${role})`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `${s(data.fromName)} yaguhaye uruhare rwa "${role}" muri Admin ya Imitungo Market.`, kind === "staff_invite" ? "Injira ukoresheje iyi email:" : "", first],
					[`Hello${hello(to)},`, `${s(data.fromName)} made you "${role}" in Imitungo Market's Admin.`, kind === "staff_invite" ? "Sign in with this email address:" : "", first],
				),
			};
		}
		case "payment_reminder": {
			const how = { mtn: "MTN MoMo", airtel: "Airtel Money", bank: "bank transfer" }[s(data.method)] ?? "MoMo";
			const amount = `Rwf ${Number(data.amount ?? 0).toLocaleString("en-US")}`;
			return {
				subject: `${s(data.ref)}: kwibutsa kwishyura | Payment reminder`,
				text: both(
					to,
					[`Muraho${hello(to)},`, `Turacyategereje ${amount} ya "${s(data.label)}" (${s(data.ref)}).`, `Ishyura ukoresheje ${how}, hanyuma utwoherereze nimero y'icyishyu.`, `${dash}/plan`],
					[`Hello${hello(to)},`, `We are still waiting for ${amount} for "${s(data.label)}" (${s(data.ref)}).`, `Pay with ${how}, then send us the transaction reference.`, `${dash}/plan`],
				),
			};
		}
		default:
			return null;
	}
}

const ROLE_WORD: Record<string, string> = { admin: "Admin", checker: "Home checker", support: "Support", editor: "Editor" };

/** the line in the bell for an email, in the person's language, with the page it opens */
export function noteOf(kind: string, data: Record<string, unknown>, lang: "rw" | "en"): { text: string; link: string } | null {
	const home = s(data.homeTitle);
	const rw = lang === "rw";
	const t = (r: string, e: string) => (rw ? r : e);
	switch (kind as MailKind) {
		case "home_live":
			return { text: t(`${home} ubu iragaragara`, `${home} is now live`), link: `/homes/${s(data.homeId)}` };
		case "home_needs_changes":
		case "change_rejected":
			return { text: t(`${home}: hari ibyo guhindura`, `${home} needs a change`), link: "/dashboard/homes" };
		case "home_hidden":
			return { text: t(`${home} ntikigaragara`, `${home} was hidden`), link: "/dashboard/homes" };
		case "change_applied":
			return { text: t(`Impinduka kuri ${home} zemejwe`, `Your changes to ${home} are live`), link: `/homes/${s(data.homeId)}` };
		case "enquiry_new":
			return { text: t(`${s(data.buyerName)} yabajije ibya ${home}`, `${s(data.buyerName)} asked about ${home}`), link: "/dashboard/enquiries" };
		case "message_unread":
			return { text: t(`Ubutumwa bwa ${s(data.fromName)}`, `Message from ${s(data.fromName)}`), link: "/dashboard/messages" };
		case "visit_requested":
		case "visit_confirmed":
		case "visit_moved":
		case "visit_cancelled": {
			const e = { visit_requested: "Visit asked for", visit_confirmed: "Visit confirmed", visit_moved: "Visit moved", visit_cancelled: "Visit cancelled" }[kind as "visit_moved"];
			const r = { visit_requested: "Gusura birasabwe", visit_confirmed: "Gusura byemejwe", visit_moved: "Gusura byimuwe", visit_cancelled: "Gusura byahagaritswe" }[kind as "visit_moved"];
			return { text: t(`${r}: ${home}`, `${e}: ${home}`), link: "/dashboard/visits" };
		}
		case "agent_approved":
			return { text: t("Wemerewe kuba umukomisiyoneri", "You are now an approved agent"), link: "/dashboard" };
		case "agent_suspended":
			return { text: t("Konti yawe y'umukomisiyoneri yahagaritswe", "Your agent account is paused"), link: "/dashboard" };
		case "owner_request":
			return { text: t(`${s(data.ref)}: nyir'inzu arabasaba ubufasha`, `${s(data.ref)}: an owner asks for your help`), link: "/dashboard/requests" };
		case "owner_request_accepted":
			return { text: t(`${s(data.agentName)} yemeye kugufasha`, `${s(data.agentName)} can help you`), link: "/ask-an-agent/request" };
		case "owner_request_chosen":
			return { text: t(`${s(data.ref)}: watoranyijwe`, `${s(data.ref)}: you were chosen`), link: "/dashboard/requests" };
		case "search_match":
			return { text: t(`Amazu mashya: ${s(data.searchName)}`, `New homes for ${s(data.searchName)}`), link: `/search${s(data.query) ? `?${s(data.query)}` : ""}` };
		case "price_drop":
			return { text: t(`${home}: igiciro cyagabanutse`, `Price drop: ${home}`), link: `/homes/${s(data.homeId)}` };
		case "staff_added":
			return { text: t("Uri mu itsinda rya Imitungo Market", `You are now ${ROLE_WORD[s(data.role)] ?? "staff"} in Admin`), link: "/admin" };
		case "payment_reminder":
			return { text: t(`${s(data.ref)}: kwibutsa kwishyura`, `${s(data.ref)}: payment reminder`), link: "/dashboard/plan" };
		case "team_joined":
			return { text: t(`${s(data.memberName)} yinjiye mu itsinda`, `${s(data.memberName)} joined your team`), link: "/dashboard/team" };
		default:
			// a turned-down application and an invite have no account page to open
			return null;
	}
}
