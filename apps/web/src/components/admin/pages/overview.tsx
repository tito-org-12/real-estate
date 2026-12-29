"use client";
import { CaretRight } from "@phosphor-icons/react";
import Link from "next/link";
import { useAdmin } from "@/data/admin-store";
import { WEEKS } from "@/data/sample/admin";
import { useAdminNav } from "../nav";

/* To do, what the team did, and (for admins) new homes each week */
export function AdminOverview() {
	const { staff, todo } = useAdminNav();
	const log = useAdmin((s) => s.log);
	const lastTwo = WEEKS.slice(-2);
	return (
		<div>
			<div className="kd-head">
				<h1 className="k-h1">Overview</h1>
			</div>
			<div className="kd-two">
				<section className="kd-card">
					<h2 className="k-h2">To do</h2>
					{todo.length ? (
						<div className="kd-rows">
							{todo.map((t) => (
								<Link key={t.t} href={t.href}>
									<span>
										<b>{t.t}</b>
										<small>{t.d}</small>
									</span>
									<CaretRight className="ic" size={18} />
								</Link>
							))}
						</div>
					) : (
						<p className="k-p" style={{ padding: "8px 0" }}>
							Nothing is waiting for you.
						</p>
					)}
				</section>
				<section className="kd-card">
					<h2 className="k-h2" style={{ marginBottom: 16 }}>
						Team activity
					</h2>
					<ol className="kd-steps">
						{log.map((a, i) => (
							<li key={`${i}-${a.text}`}>
								<b style={{ fontWeight: 500 }}>{a.text}</b>
								{a.who}, {a.time}
							</li>
						))}
					</ol>
				</section>
			</div>
			{staff === "Admin" && (
				<section className="kd-card kd-sec">
					<h2 className="k-h2" style={{ marginBottom: 8 }}>
						New homes each week
					</h2>
					<div
						className="kd-bars"
						role="img"
						aria-label={`New homes each week. The last two weeks had ${lastTwo[0]} and ${lastTwo[1]}.`}
					>
						{WEEKS.map((n, i) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: one bar for each week, in order
							<div key={i}>
								<span>{n}</span>
								<i style={{ height: n * 60 || 2 }} />
							</div>
						))}
					</div>
					<div
						className="k-small"
						style={{
							display: "flex",
							justifyContent: "space-between",
							marginTop: 8,
						}}
					>
						<span>15 June</span>
						<span>This week</span>
					</div>
				</section>
			)}
		</div>
	);
}
