import { onesaLinks } from "@/lib/portal-account";
import { OnesaLockup } from "./OnesaLockup";

/** Help and legal links for pages shown before sign-in. */
export function EntryFooter() {
  return (
    <footer className="entry-footer">
      <OnesaLockup size={20} />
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
