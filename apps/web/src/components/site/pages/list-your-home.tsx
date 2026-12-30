"use client";
import { useOwnerRequest } from "@/data/hooks";
import {
	BuildingApartment,
	HouseLine,
	type Icon,
	Images,
	Minus,
	Mountains,
	Plus,
	Storefront,
} from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { photo } from "@/data/format";
import { TYPE_FROM } from "@/data/from-api";
import { placePoint } from "@/data/geo";
import { newId, store, useStore } from "@/data/store";
import { uploadPhoto } from "@/lib/upload";
import { client, problem, queryClient } from "@/utils/orpc";
import { useParam } from "@/lib/link-state";
import { useKept } from "@/lib/use-kept";
import { PinMap } from "../area-map";
import { DistrictOptions } from "../district-select";
import { NeedUser } from "./need-user";

type Kind = "House" | "Apartment" | "Land" | "Commercial";
const KINDS: [Kind, string, Icon][] = [
	["House", "House", HouseLine],
	["Apartment", "Apartment", BuildingApartment],
	["Land", "Land", Mountains],
	["Commercial", "Office or shop", Storefront],
];
const START = {
	title: "",
	type: "House" as Kind,
	deal: "Sale" as "Sale" | "Rent",
	district: "",
	sector: "",
	size: "",
	beds: "",
	baths: "",
	upi: "",
	desc: "",
	price: "",
	show: "Show price",
	ok: false,
	/** where the owner put the pin, as "lat,lng"; "" means the middle of the sector */
	pin: "",
	/** the home's id, made once, so pressing Send twice makes one home */
	id: "",
};
type Form = typeof START;
const HEADS = [
	"List your home",
	"Size and description",
	"Photos and price",
	"Check and send",
];

const digits = (v: string) => v.replace(/\D/g, "");
const dots = (v: string) =>
	digits(v) ? Number(digits(v)).toLocaleString("en-US") : "";

function Q({
	h,
	p,
	children,
}: {
	h: string;
	p: string;
	children: React.ReactNode;
}) {
	return (
		<section className="p-q">
			<div>
				<h2>{h}</h2>
				<p>{p}</p>
			</div>
			<div className="p-a">{children}</div>
		</section>
	);
}

const KIND_TYPE = {
	House: "Houses",
	Apartment: "Apartments",
	Land: "Land",
	Commercial: "Commercial",
} as const;

/* "List your home": four steps, at least three questions on each. The question is on the left, the answer on the right.
   On Send the photos upload to Cloudinary, then the home goes to the API, in review until staff check it. */
export function ListYourHome() {
	return (
		<NeedUser>
			<ListForm />
		</NeedUser>
	);
}

function ListForm() {
	const router = useRouter();
	const ownerSent = !!useOwnerRequest().data;
	const [f, setF, forget] = useKept<Form>("im-list-your-home", START);
	const [stepText, setStep] = useParam("step", "1");
	const step = Math.max(0, Math.min(3, (Number(stepText) || 1) - 1));
	const [e, setE] = useState<Partial<Record<keyof Form | "photos", string>>>({});
	/* photos stay in this tab until Send (they are files, which session storage cannot keep) */
	const [files, setFiles] = useState<File[]>([]);
	const photos = useMemo(() => files.map((x) => URL.createObjectURL(x)), [files]);
	useEffect(() => () => photos.forEach((u) => URL.revokeObjectURL(u)), [photos]);
	const [sending, setSending] = useState("");
	const center = placePoint(f.district, f.sector) ?? placePoint("Gasabo", "");
	const pin = f.pin ? (f.pin.split(",").map(Number) as [number, number]) : null;
	const put = (v: Partial<Form>) => {
		setF((x) => ({ ...x, ...v }));
		setE((x) => ({
			...x,
			...Object.fromEntries(Object.keys(v).map((k) => [k, ""])),
		}));
	};
	const land = f.type === "Land";
	const rent = f.deal === "Rent";
	const rooms = f.type === "House" || f.type === "Apartment";
	const tips = (
		land
			? [
					["The plot", "hills"],
					["The view", "volcano"],
				]
			: f.type === "Commercial"
				? [
						["Front", "shop"],
						["Inside", "office"],
						["Meeting room", "boardroom"],
					]
				: [
						["Front", "villa"],
						["Living room", "living"],
						["Kitchen", "kitchen"],
						["Bedroom", "bedroom"],
						["Bathroom", "bathroom"],
						["Garden", "court"],
					]
	).map(([t, n]) => ({ t, src: photo(n) }));
	const mine = photos.map((u, i) => ({
		t: i ? `Photo ${i + 1}` : "Cover",
		src: u,
	}));
	const priceText =
		f.show === "Price on request"
			? f.show
			: `Rwf ${dots(f.price)}${rent ? " a month" : ""}`;
	const go = (i: number) => {
		window.scrollTo(0, 0);
		setE({});
		setStep(String(i + 1));
	};
	const showErr = () =>
		setTimeout(
			() =>
				document.querySelector(".k-err")?.scrollIntoView({ block: "center" }),
			60,
		);
	const next = () => {
		const x: typeof e = {};
		if (step === 0) {
			if (!f.district) x.district = "Choose the district.";
			if (!f.sector.trim()) x.sector = "Enter the sector.";
		}
		if (step === 1) {
			if (!f.size) x.size = "Enter the size in m².";
			if (rooms && !f.beds) x.beds = "Add the number of bedrooms.";
			if (!f.title.trim()) x.title = "Enter a title.";
		}
		if (step === 2 && !f.price)
			x.price = rent ? "Enter the rent." : "Enter the price.";
		if (step === 2 && !files.length) x.photos = "Add at least one photo.";
		if (step === 3 && !f.ok) x.ok = "Tick the box to send your home.";
		if (Object.keys(x).length) {
			setE(x);
			return showErr();
		}
		if (step < 3) return go(step + 1);
		void send();
	};
	const send = async () => {
		const point = pin ?? center;
		if (!point) return store.say("Choose the district first.");
		const id = f.id || newId();
		if (!f.id) setF((x) => ({ ...x, id }));
		try {
			const ids: string[] = [];
			for (const [i, file] of files.entries()) {
				setSending(`Uploading photo ${i + 1} of ${files.length}…`);
				ids.push(await uploadPhoto(file));
			}
			setSending("Sending…");
			await client.myHomes.save({
				id,
				title: f.title.trim(),
				deal: f.deal === "Rent" ? "rent" : "sale",
				type: TYPE_FROM[KIND_TYPE[f.type]],
				district: f.district,
				sector: f.sector.trim(),
				price: Number(f.price) || 0,
				priceOnRequest: f.show === "Price on request",
				beds: Number(f.beds) || 0,
				baths: Number(f.baths) || 0,
				size: Number(f.size) || 0,
				upi: f.upi.trim() || null,
				description: f.desc.trim(),
				lat: point[0],
				lng: point[1],
				photos: ids.map((publicId, i) => ({ publicId, alt: i ? "" : f.title.trim() })),
			});
			void queryClient.invalidateQueries({ queryKey: ["my-homes"] });
			forget();
			router.push("/sent?what=home");
		} catch (e) {
			store.say(problem(e));
		}
		setSending("");
	};
	const counter = (k: "beds" | "baths", label: string, word: string) => {
		const n = Number(f[k]) || 0;
		const to = (v: number) => () => put({ [k]: v > 0 ? String(v) : "" });
		return (
			<div className="p-count">
				<span>{label}</span>
				<span className="p-step">
					<button
						type="button"
						aria-label={`Fewer ${word}`}
						disabled={n < 1}
						onClick={to(n - 1)}
					>
						<Minus className="ic" size={18} />
					</button>
					<b aria-live="polite">{n}</b>
					<button
						type="button"
						aria-label={`More ${word}`}
						onClick={to(Math.min(n + 1, 30))}
					>
						<Plus className="ic" size={18} />
					</button>
				</span>
			</div>
		);
	};
	const err = (k: keyof Form | "photos") =>
		e[k] ? (
			<span className="k-err" role="alert">
				{e[k]}
			</span>
		) : null;
	const segs = (
		label: string,
		list: [string, string][],
		cur: string,
		set: (v: string) => void,
	) => (
		// biome-ignore lint/a11y/useSemanticElements: the design's segmented control and map; a fieldset adds a border and padding the design CSS does not reset
		<div className="k-segs" role="group" aria-label={label}>
			{list.map(([v, t]) => (
				<button
					key={v}
					type="button"
					className={`k-seg ${cur === v ? "on" : ""}`}
					aria-pressed={cur === v}
					onClick={() => set(v)}
				>
					{t}
				</button>
			))}
		</div>
	);
	const rows: [string, string][] = [
		["Title", f.title],
		[
			"Type",
			`${KINDS.find((k) => k[0] === f.type)?.[1]}${rent ? " to rent" : " for sale"}`,
		],
		["Where", `${f.sector}, ${f.district}`],
		["Size", `${f.size} m²`],
		...(rooms
			? ([
					["Bedrooms", f.beds],
					...(f.baths ? [["Bathrooms", f.baths]] : []),
				] as [string, string][])
			: []),
		[rent ? "Rent" : "Price", `Rwf ${dots(f.price)}${rent ? " a month" : ""}`],
		["Photos", mine.length ? String(mine.length) : "None added yet"],
	];

	return (
		<div className="page">
			<div className="w p-ask">
				<h1 className="k-h1">{HEADS[step]}</h1>
				{step === 0 && (
					<p className="p-note">
						Want someone to do it for you?{" "}
						<Link
							className="k-link"
							href={
								(ownerSent ? "/ask-an-agent/request" : "/ask-an-agent") as Route
							}
						>
							{ownerSent ? "See my request" : "Ask an agent"}
						</Link>
					</p>
				)}
				<div className="p-qs">
					{step === 0 && (
						<>
							<Q h="What is it?" p="Choose one.">
								<div className="p-kinds">
									{KINDS.map(([v, label, I]) => (
										<button
											key={v}
											type="button"
											aria-pressed={f.type === v}
											onClick={() => put({ type: v })}
										>
											<I className="ic" size={28} />
											<span>{label}</span>
										</button>
									))}
								</div>
							</Q>
							<Q h="Sell or rent out?" p="How you want to offer it.">
								{segs(
									"Sell or rent out",
									[
										["Sale", "Sell it"],
										["Rent", "Rent it out"],
									],
									f.deal,
									(v) =>
										put({
											deal: v as Form["deal"],
											...(f.deal === v ? {} : { price: "" }),
										}),
								)}
							</Q>
							<Q h="Where is it?" p="The district and the sector.">
								<div className="p-two">
									<div>
										<label>
											<span className="k-label">District</span>
											<select
												className="k-input"
												value={f.district}
												aria-invalid={!!e.district}
												onChange={(x) => put({ district: x.target.value })}
											>
												<DistrictOptions />
											</select>
										</label>
										{err("district")}
									</div>
									<div>
										<label>
											<span className="k-label">Sector</span>
											<input
												className="k-input"
												value={f.sector}
												aria-invalid={!!e.sector}
												onChange={(x) => put({ sector: x.target.value })}
												placeholder="Nyarutarama"
											/>
										</label>
										{err("sector")}
									</div>
								</div>
							</Q>
							{center && (
								<Q
									h="Put the pin on it"
									p="Tap the map where the home is. Only you and our staff see this point; others see the area around it."
								>
									<PinMap
										center={center}
										value={pin}
										onChange={(p) => put({ pin: p.join(",") })}
									/>
								</Q>
							)}
						</>
					)}
					{step === 1 && (
						<>
							<Q
								h="How big is it?"
								p={rooms ? "The size and the rooms." : "The size."}
							>
								<div>
									<label>
										<span className="k-label">Size</span>
										<span className="p-unit">
											<input
												className="k-input"
												value={f.size}
												aria-invalid={!!e.size}
												onChange={(x) => put({ size: digits(x.target.value) })}
												placeholder="320"
												inputMode="numeric"
											/>
											<i>m²</i>
										</span>
									</label>
									{err("size")}
								</div>
								{rooms && (
									<div>
										{counter("beds", "Bedrooms", "bedrooms")}
										{err("beds")}
										{counter("baths", "Bathrooms", "bathrooms")}
									</div>
								)}
							</Q>
							<Q h="Give it a title" p="Short and clear. People see it first.">
								<input
									className="k-input"
									aria-label="Title"
									value={f.title}
									aria-invalid={!!e.title}
									onChange={(x) => put({ title: x.target.value })}
									placeholder={
										land
											? "Flat plot near the main road"
											: f.type === "Commercial"
												? "Shop on a busy street"
												: "Hillside villa with valley views"
									}
								/>
								{err("title")}
							</Q>
							<Q
								h="Tell people about it"
								p="Optional. Say what is good about it."
							>
								<textarea
									className="k-input"
									aria-label="Description"
									rows={5}
									value={f.desc}
									onChange={(x) => put({ desc: x.target.value })}
									placeholder={
										land
											? "Near the road, water and electricity close by."
											: f.type === "Commercial"
												? "Ground floor, parking in front."
												: "Quiet street, large garden, water tank."
									}
								/>
							</Q>
							<Q
								h="Parcel number, UPI"
								p="Optional. Used to check the title. Buyers never see it."
							>
								<input
									className="k-input"
									aria-label="Parcel number, UPI"
									value={f.upi}
									onChange={(x) => put({ upi: x.target.value })}
									placeholder="1/02/03/04/1234"
								/>
							</Q>
						</>
					)}
					{step === 2 && (
						<>
							<Q
								h="Add photos"
								p={
									land
										? "The plot, the road and the view."
										: "The front and each room."
								}
							>
								<label className="k-drop p-drop">
									<Images className="ic" size={28} />
									<span className="k-link">Choose photos</span>
									<input
										type="file"
										accept="image/*"
										multiple
										className="k-file"
										aria-invalid={!!e.photos}
										onChange={(x) => {
											const files = [...(x.target.files ?? [])].slice(0, 20);
											setFiles((p) => [...p, ...files].slice(0, 20));
											setE((x) => ({ ...x, photos: "" }));
										}}
									/>
								</label>
								{err("photos")}
								<div>
									<p className="p-note">
										{mine.length ? "Your photos" : "Examples of good photos"}
									</p>
									<div className="p-pics">
										{(mine.length ? mine : tips).map((u) => (
											<div key={u.src}>
												<div
													className="k-pic"
													style={{ backgroundImage: `url('${u.src}')` }}
												/>
												<span>{u.t}</span>
											</div>
										))}
									</div>
								</div>
							</Q>
							<Q
								h={rent ? "How much is the rent?" : "What is the price?"}
								p={rent ? "For one month, in Rwf." : "In Rwf."}
							>
								<div>
									<span className="p-unit">
										<input
											className="k-input"
											aria-label={rent ? "Rent a month in Rwf" : "Price in Rwf"}
											value={dots(f.price)}
											aria-invalid={!!e.price}
											onChange={(x) => put({ price: digits(x.target.value) })}
											placeholder={rent ? "650,000" : "185,000,000"}
											inputMode="numeric"
										/>
										<i>Rwf</i>
									</span>
									{err("price")}
								</div>
								{!rent && (
									<p className="p-note">
										Not sure about the price?{" "}
										<Link className="k-link" href="/value">
											See a price range
										</Link>
									</p>
								)}
							</Q>
							<Q h="Show the price?" p="People ask you for it if you hide it.">
								{segs(
									"Price on the page",
									[
										["Show price", "Show it"],
										["Price on request", "Hide it"],
									],
									f.show,
									(v) => put({ show: v }),
								)}
							</Q>
						</>
					)}
					{step === 3 && (
						<>
							<Q h="What people will see" p="Your card on the website.">
								<div className="p-see">
									<div
										className="k-pic"
										style={
											mine.length
												? { backgroundImage: `url('${mine[0].src}')` }
												: { backgroundColor: "var(--soft)" }
										}
									>
										{!mine.length && <span>No photo yet</span>}
									</div>
									<b>{priceText}</b>
									<span>{f.title}</span>
									<small>{`${f.sector}, ${f.district}`}</small>
								</div>
							</Q>
							<Q h="Your answers" p="Press Back to change one.">
								<div className="p-rows">
									{rows.map(([k, v]) => (
										<div key={k} className="kd-kv">
											<span>{k}</span>
											<span>{v}</span>
										</div>
									))}
								</div>
							</Q>
							<Q
								h="Can you list it?"
								p="We check it within 24 hours. Then it goes on the website."
							>
								<label className="p-tick">
									<input
										type="checkbox"
										className="k-check"
										checked={f.ok}
										onChange={() => put({ ok: !f.ok })}
									/>
									<span>
										I own this property or have the owner's permission to list
										it.
									</span>
								</label>
								{err("ok")}
							</Q>
						</>
					)}
				</div>
			</div>
			<div className="p-bar">
				<ol className="w-prog" aria-hidden="true">
					{[0, 1, 2, 3].map((i) => (
						<li key={i} className={i <= step ? "on" : ""} />
					))}
				</ol>
				<div className="w">
					<button
						type="button"
						className="k-link"
						onClick={() => (step ? go(step - 1) : router.push("/"))}
					>
						Back
					</button>
					<span>{`Step ${step + 1} of 4`}</span>
					<button type="button" className="k-btn" disabled={!!sending} onClick={next}>
						{sending || (step === 3 ? "Send for checking" : "Continue")}
					</button>
				</div>
			</div>
		</div>
	);
}
