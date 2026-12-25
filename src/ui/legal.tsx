import type { ComponentChildren } from 'preact';
import { isNative, openExternal } from '../native';

/** Static pages of public/legal/, published with the website. Other builds point to the website. */
const BASE = __NET__ === 'peer' ? 'legal/' : 'https://thelexaa.github.io/Complices.beta.v1/legal/';

export function LegalLink({ page, children }: { page: 'confidentialite' | 'conditions' | 'mentions-legales' | 'support'; children: ComponentChildren }) {
  const url = BASE + page + '.html';
  return (
    <a class="legal-link" href={url} target="_blank" rel="noopener" onClick={(e) => { if (isNative()) { e.preventDefault(); void openExternal(url); } }}>{children}</a>
  );
}

export function LegalLinks() {
  return (
    <nav class="legal" aria-label="Informations légales">
      <LegalLink page="confidentialite">Confidentialité</LegalLink>
      <LegalLink page="conditions">Conditions</LegalLink>
      <LegalLink page="mentions-legales">Mentions légales</LegalLink>
      <LegalLink page="support">Assistance</LegalLink>
    </nav>
  );
}
