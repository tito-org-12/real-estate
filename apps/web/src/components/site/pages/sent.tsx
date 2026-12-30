"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

/* after "List your home" or "Apply as an agent" */
export function Sent() {
	const agent = useSearchParams().get("what") === "agent";
	return (
		<div className="page">
			<div className="w w-done">
				<h1 className="k-h1">
					{agent ? "We are checking your documents" : "Your home was sent"}
				</h1>
				{agent && <p className="k-p">We will email you when we have checked them.</p>}
				<div className="kd-card" style={{ textAlign: "left" }}>
					<ol className="kd-steps">
						<li className="ok">
							<b>{agent ? "Application sent" : "Sent to Imitungo Market"}</b>
						</li>
						<li className="now">
							<b>
								{agent
									? "We check your ID and agency within two working days"
									: "We check it within 24 hours"}
							</b>
						</li>
						<li>
							<b>
								{agent ? "Your profile goes live" : "It goes on the website"}
							</b>
						</li>
					</ol>
				</div>
				<div className="k-row" style={{ justifyContent: "center" }}>
					<Link
						className="k-btn"
						href={agent ? "/dashboard" : "/dashboard/homes"}
					>
						{agent ? "Open my dashboard" : "See my homes"}
					</Link>
					<Link className="k-btn sec" href="/">
						Back to home
					</Link>
				</div>
			</div>
		</div>
	);
}
