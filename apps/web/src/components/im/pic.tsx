import Image from "next/image";
import { photo } from "@/data/format";

/* a photo inside a k-pic box; the box gives the shape, the image fills it */
export function Fill({
	name,
	alt,
	sizes,
	priority,
}: {
	name: string;
	alt: string;
	sizes: string;
	priority?: boolean;
}) {
	return (
		<Image
			src={photo(name)}
			alt={alt}
			fill
			sizes={sizes}
			priority={priority}
			style={{ objectFit: "cover", zIndex: 0 }}
		/>
	);
}

/** card photo widths: one column on phones, about four across on a computer */
export const CARD_SIZES =
	"(max-width: 640px) 100vw, (max-width: 1100px) 50vw, 330px";
