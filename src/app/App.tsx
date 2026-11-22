import type { JSX } from 'react';
import { APP_NAME, APP_TAGLINE } from '@/constants/app';

export function App(): JSX.Element {
  return (
    <main className="app-shell">
      <section className="welcome-panel" aria-labelledby="app-title">
        <div className="brand-mark" aria-hidden="true"><span className="brand-mark__core" /></div>
        <p className="eyebrow">THE ART OF PLAYING TOGETHER</p>
        <h1 id="app-title">{APP_NAME}</h1>
        <p className="tagline">{APP_TAGLINE}</p>
        <p className="welcome-copy" lang="ar" dir="rtl">لحظات تجمعكم، وألعاب تصنع حكاياتكم.</p>
        <span className="build-label">FOUNDATION · 0.1.0</span>
      </section>
    </main>
  );
}
