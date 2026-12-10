import { onesaLinks } from "@/lib/portal-account";

/** Help and legal links for pages shown before sign-in. */
export function EntryFooter() {
  return (
    <footer className="entry-footer">
      <span>Smart Logistics by Onesa</span>
      <nav aria-label="Help and legal">
        <a href={onesaLinks.help}>Help</a>
        <a href={onesaLinks.privacy}>Privacy</a>
        <a href={onesaLinks.impressum} lang="de">
          Impressum
        </a>
        <a href={onesaLinks.accessibility}>Accessibility</a>
      </nav>
    </footer>
  );
}
