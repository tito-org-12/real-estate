"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Tip } from "@/components/im/tip";
import { useMe } from "@/data/dash-data";
import { SPEC_FROM } from "@/data/from-api";
import { useSite } from "@/data/hooks";
import { useParam } from "@/lib/link-state";
import { uploadIdPhoto } from "@/lib/upload";
import { useKept } from "@/lib/use-kept";
import { client, problem, queryClient } from "@/utils/orpc";
import { HowItWorks, Steps } from "./ask-an-agent";
import { NeedUser } from "./need-user";

const START = {
	name: "",
	phone: "",
	market: "Kigali",
	nid: "",
	agency: "",
	years: "",
	spec: "Houses",
};
type Form = typeof START;
const GRID: React.CSSProperties = {
	display: "grid",
	gridTemplateColumns: "repeat(auto-fit,minmax(min(240px,100%),1fr))",
	gap: "24px 24px",
};

export function BecomeAnAgent() {
	return (
		<NeedUser>
			<Apply />
		</NeedUser>
	);
}

/* someone who already applied sees where it stands instead of the form */
function Apply() {
	const mine = useQuery({ queryKey: ["agent-mine"], queryFn: () => client.agents.mine() });
	if (mine.isPending) return <div className="page" />;
	const a = mine.data;
	if (a && a.status !== "applied")
		return (
			<div className="page">
				<div className="w" style={{ paddingTop: "var(--top)", maxWidth: 640 }}>
					<h1 className="k-h1">
						{a.status === "approved" ? "You are an agent on Imitungo Market" : "Your agent account is paused"}
					</h1>
					<p className="k-p" style={{ margin: "16px 0 24px" }}>
						{a.status === "approved"
							? "Your profile is on the agents page. Change it in your dashboard."
							: a.reason || "Write to hello@imitungomarket.com to ask why."}
					</p>
					<div className="k-row">
						{a.status === "approved" && (
							<Link className="k-btn" href={`/agents/${a.slug}`}>
								See my profile
							</Link>
						)}
						<Link className="k-btn sec" href="/dashboard">
							Open my dashboard
						</Link>
					</div>
				</div>
			</div>
		);
	return <ApplyForm again={!!a} />;
}

function ApplyForm({ again }: { again: boolean }) {
	const router = useRouter();
	// Admin settings "Ask agents for an ID"
	const needId = useSite().needId;
	const me = useMe().data;
	const [g, setG, forget] = useKept<Form>("im-become-an-agent", START);
	const [stepText, setStep] = useParam("step", "1");
	const step = Math.max(0, Math.min(2, (Number(stepText) || 1) - 1));
	const [e, setE] = useState<Partial<Record<keyof Form | "doc", string>>>({});
	const [doc, setDoc] = useState<File | null>(null);
	const [sending, setSending] = useState(false);
	const [fail, setFail] = useState("");
	const set = (k: keyof Form, v: string) => {
		setG((x) => ({ ...x, [k]: v }));
		setE((x) => ({ ...x, [k]: "" }));
	};
	const input = (
		k: keyof Form,
		label: string,
		ph: string,
		extra: React.InputHTMLAttributes<HTMLInputElement> = {},
	) => (
		<label>
			<span className="k-label">{label}</span>
			<input
				className="k-input"
				value={g[k]}
				aria-invalid={!!e[k]}
				onChange={(x) => set(k, x.target.value)}
				placeholder={ph}
				{...extra}
			/>
		</label>
	);
	const err = (k: keyof Form) =>
		e[k] ? (
			<span className="k-err" role="alert">
				{e[k]}
			</span>
		) : null;
	const go = (i: number) => {
		window.scrollTo(0, 0);
		setE({});
		setStep(String(i + 1));
	};
	const next = () => {
		const x: typeof e = {};
		if (step === 0) {
			if (!g.name.trim()) x.name = "Enter your name.";
			if (g.phone.replace(/\D/g, "").length < 9)
				x.phone = "Enter a full phone number.";
		}
		if (step === 1) {
			if (needId && g.nid.replace(/\D/g, "").length !== 16) x.nid = "Enter all 16 digits.";
			if (!g.agency.trim()) x.agency = "Enter the agency name.";
			if (needId && !doc && !again) x.doc = "Add a photo of your national ID.";
		}
		if (Object.keys(x).length) {
			setE(x);
			return setTimeout(
				() =>
					document.querySelector(".k-err")?.scrollIntoView({ block: "center" }),
				60,
			);
		}
		if (step < 2) return go(step + 1);
		void send();
	};
	const send = async () => {
		setSending(true);
		setFail("");
		try {
			const idPhotoId = needId && doc ? await uploadIdPhoto(doc) : null;
			await client.agents.apply({
				name: g.name.trim(),
				phone: g.phone.trim(),
				market: g.market as "Kigali" | "Musanze" | "Rubavu" | "Nationwide",
				agencyName: g.agency.trim(),
				spec: SPEC_FROM[g.spec] ?? "all",
				years: Number(g.years.replace(/\D/g, "")) || 0,
				nationalId: needId ? g.nid : "",
				idPhotoId,
			});
			forget();
			void queryClient.invalidateQueries({ queryKey: ["agent-mine"] });
			void queryClient.invalidateQueries({ queryKey: ["me"] });
			router.push("/sent?what=agent");
		} catch (x) {
			setFail(x instanceof Error && !("status" in x) ? x.message : problem(x));
		} finally {
			setSending(false);
		}
	};
	const rows: [string, string][] = [
		["Name", g.name],
		["Phone", g.phone],
		["Email", me?.email ?? ""],
		["Works in", g.market],
		...(needId ? ([["National ID", g.nid]] as [string, string][]) : []),
		["Agency", g.agency],
		["Specialty", g.spec],
		["ID photo", doc ? doc.name : again ? "The one you sent before" : "None added yet"],
	];
	return (
		<div className="page">
			<div className="w w-form">
				<div>
					<h1 className="k-h1">Apply as an agent</h1>
					<Steps list={["About you", "Your work", "Check"]} at={step} />
					{step === 0 && (
						<div style={{ animation: "k-in .2s ease" }}>
							<h2 className="k-h2" style={{ marginBottom: 24 }}>
								About you
							</h2>
							<div style={GRID}>
								<div>
									{input("name", "Full name", "Aline Kayitesi", {
										autoComplete: "name",
									})}
									{err("name")}
								</div>
								<div>
									{input("phone", "Phone or WhatsApp", "+250 788 000 000", {
										type: "tel",
										autoComplete: "tel",
									})}
									{err("phone")}
								</div>
								<div>
									<label>
										<span className="k-label">Email, from your account</span>
										<input className="k-input" value={me?.email ?? ""} readOnly disabled />
									</label>
								</div>
								<div>
									<label>
										<span className="k-label">Where you work</span>
										<select
											className="k-input"
											value={g.market}
											onChange={(x) => set("market", x.target.value)}
										>
											{["Kigali", "Musanze", "Rubavu", "Nationwide"].map(
												(v) => (
													<option key={v}>{v}</option>
												),
											)}
										</select>
									</label>
								</div>
							</div>
						</div>
					)}
					{step === 1 && (
						<div style={{ animation: "k-in .2s ease" }}>
							<h2 className="k-h2" style={{ marginBottom: 24 }}>
								Your work
							</h2>
							<div style={GRID}>
								{needId && (
									<div>
										{input("nid", "National ID number", "16 digits", {
											inputMode: "numeric",
										})}
										{err("nid")}
									</div>
								)}
								<div className="has-tip">
									{input("agency", "Agency name", "Ridge & Co. Properties")}
									<Tip text="Write Independent if you work alone." />
									{err("agency")}
								</div>
								<div>
									{input("years", "Years as an agent (optional)", "7", {
										inputMode: "numeric",
									})}
								</div>
								<div>
									<label>
										<span className="k-label">Specialty</span>
										<select
											className="k-input"
											value={g.spec}
											onChange={(x) => set("spec", x.target.value)}
										>
											{["Houses", "Apartments", "Commercial", "Land", "All kinds of homes"].map(
												(v) => (
													<option key={v}>{v}</option>
												),
											)}
										</select>
									</label>
								</div>
							</div>
							{needId && (
							<>
							<label
								className="k-drop"
								style={{
									display: "block",
									padding: "32px 24px",
									textAlign: "center",
									marginTop: 24,
									cursor: "pointer",
								}}
							>
								<span className="k-link">
									{doc ? "Choose another photo" : "Add a photo of your national ID"}
								</span>
								<input
									type="file"
									accept="image/*,.pdf"
									className="k-file"
									onChange={(x) => {
										setDoc(x.target.files?.[0] ?? null);
										setE((v) => ({ ...v, doc: "" }));
									}}
								/>
							</label>
							<div
								className="t-small"
								style={{ color: "var(--mute)", marginTop: 8 }}
							>
								{doc
									? doc.name
									: again
										? "We have the photo you sent before. Add a new one only if it changed."
										: "Only Imitungo Market staff can open it. It never shows on the website."}
							</div>
							{e.doc && (
								<span className="k-err" role="alert">
									{e.doc}
								</span>
							)}
							</>
							)}
						</div>
					)}
					{fail && (
						<div className="kd-note bad" role="alert" style={{ margin: "24px 0" }}>
							{fail}
						</div>
					)}
					{step === 2 && (
						<div style={{ animation: "k-in .2s ease" }}>
							<h2 className="k-h2" style={{ marginBottom: 24 }}>
								Check your answers
							</h2>
							<div className="k-box">
								{rows.map(([k, v]) => (
									<div key={k} className="kd-kv">
										<span>{k}</span>
										<span>{v}</span>
									</div>
								))}
							</div>
						</div>
					)}
					<div className="w-formfoot">
						<button
							type="button"
							className="k-btn sec"
							onClick={() => (step ? go(step - 1) : router.push("/"))}
						>
							Back
						</button>
						<button type="button" className="k-btn" disabled={sending} onClick={next}>
							{sending ? "Sending..." : step === 2 ? (again ? "Send again" : "Send application") : "Continue"}
						</button>
					</div>
				</div>
				<HowItWorks
					title="What happens next"
					steps={[
						"You send your papers",
						"We check them within two working days",
						"You choose a plan",
						"You add your homes",
					]}
				/>
			</div>
		</div>
	);
}
