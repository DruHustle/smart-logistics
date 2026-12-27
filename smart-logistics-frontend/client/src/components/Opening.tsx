import type { ReactNode } from "react";
import { EntryFooter } from "./EntryFooter";
import { OnesaLockup } from "./OnesaLockup";

/**
 * The first view of Onesa Logistics. The picture was generated for
 * Onesa (it looks like a photograph but shows no real port) and always sits on
 * a dark ink, so the copy keeps its contrast in both colour schemes.
 */
export const openingAlt =
  "Illustration of a white truck carrying a container through a port at dawn, with stacked containers and a crane behind it.";

const art = `${import.meta.env.BASE_URL}opening/`;

export function OpeningArt({
  className = "opening-art",
  portraitOnly = false,
}: {
  className?: string;
  portraitOnly?: boolean;
}) {
  if (portraitOnly)
    return (
      <picture className={className}>
        <img
          src={`${art}logistics-portrait-1024.webp`}
          alt={openingAlt}
          width={1024}
          height={1280}
          fetchPriority="high"
          decoding="async"
        />
      </picture>
    );
  return (
    <picture className={className}>
      <source
        media="(max-width: 47.99rem)"
        srcSet={`${art}logistics-portrait-1024.webp`}
        width={1024}
        height={1280}
      />
      <img
        src={`${art}logistics-1536.webp`}
        srcSet={`${art}logistics-1024.webp 1024w, ${art}logistics-1536.webp 1536w`}
        sizes="100vw"
        alt={openingAlt}
        width={1536}
        height={1024}
        fetchPriority="high"
        decoding="async"
      />
    </picture>
  );
}

export const entryTitle = "Every load finds its way.";
export const entryLead = "Shipments, orders and exceptions in one view.";

/**
 * Artwork beside a form, for account pages that need input. The sign-in page
 * uses the headline as its H1; other pages bring their own H1 in the form.
 */
export function EntrySplit({
  headline = false,
  children,
}: {
  headline?: boolean;
  children: ReactNode;
}) {
  const Title = headline ? "h1" : "p";
  return (
    <div className="entry-page entry-split">
      <main>
        <div className="entry-visual">
          <OpeningArt className="entry-art" portraitOnly />
          <OnesaLockup size={30} tone="onDark" />
          <div className="entry-visual-copy">
            <Title className="entry-visual-title">{entryTitle}</Title>
            <p>{entryLead}</p>
          </div>
        </div>
        <div className="entry-form">{children}</div>
      </main>
      <EntryFooter />
    </div>
  );
}
