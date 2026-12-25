import type { ComponentChildren } from 'preact';
import { T } from '../i18n';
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
    <nav class="legal" aria-label={T.common.legalNav}>
      <LegalLink page="confidentialite">{T.common.privacy}</LegalLink>
      <LegalLink page="conditions">{T.common.terms}</LegalLink>
      <LegalLink page="mentions-legales">{T.common.imprint}</LegalLink>
      <LegalLink page="support">{T.common.support}</LegalLink>
    </nav>
  );
}
