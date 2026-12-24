import type { ReactNode } from "react";
import { EntryFooter } from "./EntryFooter";
import { OnesaLockup } from "./OnesaLockup";

/**
 * The first view of Onesa Logistics. The artwork is an original Onesa render
 * (not a photograph) and always sits on a dark ink, so the copy keeps its
 * contrast in both colour schemes.
 */
export const openingAlt =
  "Illustration of a white truck with its headlights on, leaving a container port at dusk between stacked containers and lit cranes.";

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
          src={`${art}logistics-portrait.webp`}
          alt={openingAlt}
          width={1080}
          height={1350}
          fetchPriority="high"
          decoding="async"
        />
      </picture>
    );
  return (
    <picture className={className}>
      <source
        media="(max-width: 47.99rem)"
        srcSet={`${art}logistics-portrait.webp`}
        width={1080}
        height={1350}
      />
      <img
        src={`${art}logistics-1440.webp`}
        srcSet={`${art}logistics-1440.webp 1440w, ${art}logistics-2200.webp 2200w`}
        sizes="100vw"
        alt={openingAlt}
        width={2200}
        height={1376}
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
