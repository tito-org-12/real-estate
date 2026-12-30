import Link from "next/link";

/* an empty page until the owner decides what a car listing needs */
export function Cars() {
	return (
		<div className="page">
			<div className="w" style={{ paddingTop: "var(--top)" }}>
				<div className="w-head">
					<div>
						<h1 className="k-h1">Cars</h1>
					</div>
				</div>
				<div className="k-empty">
					<h2 className="k-h3">No cars for sale yet</h2>
					<p className="k-p">Look at homes and land while you wait.</p>
					<div className="k-row">
						<Link href="/search" className="k-btn">
							See homes and land
						</Link>
					</div>
				</div>
			</div>
		</div>
	);
}
