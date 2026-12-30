"use client";
import {
	Bathtub,
	Bed,
	CaretLeft,
	CaretRight,
	Ruler,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { per, rwf, sizeText } from "@/data/format";
import type { Home } from "@/data/types";
import { Heart } from "./heart";
import { CARD_SIZES, Fill } from "./pic";

/* The one home card, used everywhere: photo 4 by 3, price, name, place, then beds, baths and size. */
export function HomeCard({
	home: p,
	hot,
	onEnter,
	onLeave,
	priority,
}: {
	home: Home;
	hot?: boolean;
	onEnter?: () => void;
	onLeave?: () => void;
	priority?: boolean;
}) {
	const router = useRouter();
	const [i, setI] = useState(0);
	const n = p.photos.length;
	const turn = (k: number) => (e: React.MouseEvent) => {
		e.stopPropagation();
		setI((x) => (x + k + n) % n);
	};
	const href = `/homes/${p.id}` as const;
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: the name inside is the link for keyboards; the whole card is a bigger target for the mouse
		<article
			className={`k-card ${hot ? "hot" : ""}`}
			onClick={() => router.push(href)}
			onMouseEnter={onEnter}
			onMouseLeave={onLeave}
		>
			<div className="k-pic">
				<Fill
					name={p.photos[i]}
					alt={p.label}
					sizes={CARD_SIZES}
					priority={priority && i === 0}
				/>
				<Heart id={p.id} title={p.title} />
				{p.promoted && (
					<span className="k-tag" style={{ position: "absolute", left: 12, top: 12, zIndex: 1 }}>
						Promoted
					</span>
				)}
				{n > 1 && (
					<>
						<button
							type="button"
							className="k-arrow l"
							aria-label="Photo before"
							onClick={turn(-1)}
						>
							<CaretLeft className="ic" size={18} />
						</button>
						<button
							type="button"
							className="k-arrow r"
							aria-label="Next photo"
							onClick={turn(1)}
						>
							<CaretRight className="ic" size={18} />
						</button>
					</>
				)}
			</div>
			<div className="p">
				{rwf(p.amount)}
				<small>{per(p)}</small>
			</div>
			<Link className="n" href={href} onClick={(e) => e.stopPropagation()}>
				{p.title}
			</Link>
			<div className="k-small">{p.place}</div>
			<div className="k-facts">
				{p.beds > 0 && (
					<span role="img" aria-label={`${p.beds} bedrooms`}>
						<Bed className="ic" size={18} />
						{p.beds}
					</span>
				)}
				{p.baths > 0 && (
					<span role="img" aria-label={`${p.baths} bathrooms`}>
						<Bathtub className="ic" size={18} />
						{p.baths}
					</span>
				)}
				<span role="img" aria-label={`Size ${sizeText(p.m2)}`}>
					<Ruler className="ic" size={18} />
					{sizeText(p.m2)}
				</span>
			</div>
		</article>
	);
}
