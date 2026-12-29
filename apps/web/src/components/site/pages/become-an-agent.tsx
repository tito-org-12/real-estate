"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Tip } from "@/components/im/tip";
import { useParam } from "@/lib/link-state";
import { useKept } from "@/lib/use-kept";
import { HowItWorks, Steps } from "./ask-an-agent";

const START = {
	name: "",
	phone: "",
	email: "",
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
	const router = useRouter();
	const [g, setG, forget] = useKept<Form>("im-become-an-agent", START);
	const [stepText, setStep] = useParam("step", "1");
	const step = Math.max(0, Math.min(2, (Number(stepText) || 1) - 1));
	const [e, setE] = useState<Partial<Record<keyof Form, string>>>({});
	/* file names only; at integration the files upload with the application */
	const [docs, setDocs] = useState<string[]>([]);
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
			if (!/^\S+@\S+\.\S+$/.test(g.email.trim()))
				x.email = "Enter a valid email address.";
		}
		if (step === 1) {
			if (g.nid.replace(/\D/g, "").length !== 16)
				x.nid = "Enter all 16 digits.";
			if (!g.agency.trim()) x.agency = "Enter the agency name.";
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
		forget();
		router.push("/sent?what=agent");
	};
	const rows: [string, string][] = [
		["Name", g.name],
		["Phone", g.phone],
		["Email", g.email],
		["Works in", g.market],
		["National ID", g.nid],
		["Agency", g.agency],
		["Specialty", g.spec],
		["Documents", docs.length ? String(docs.length) : "None added yet"],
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
									{input("email", "Email", "aline@example.com", {
										type: "email",
										autoComplete: "email",
									})}
									{err("email")}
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
								<div>
									{input("nid", "National ID number", "16 digits", {
										inputMode: "numeric",
									})}
									{err("nid")}
								</div>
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
											{["Houses", "Apartments", "Commercial", "Land"].map(
												(v) => (
													<option key={v}>{v}</option>
												),
											)}
										</select>
									</label>
								</div>
							</div>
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
								<span className="k-link">Add your ID and agency letter</span>
								<input
									type="file"
									accept="image/*,.pdf"
									multiple
									className="k-file"
									onChange={(x) => {
										const names = [...(x.target.files ?? [])].map(
											(f) => f.name,
										);
										setDocs((d) => [...d, ...names]);
									}}
								/>
							</label>
							<div
								className="t-small"
								style={{ color: "var(--mute)", marginTop: 8 }}
							>
								{docs.join(", ")}
							</div>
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
						<button type="button" className="k-btn" onClick={next}>
							{step === 2 ? "Send application" : "Continue"}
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
