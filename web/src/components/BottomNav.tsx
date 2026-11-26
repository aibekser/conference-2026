// Two tabs, always in reach of the thumb: the day, and choosing a section.

import { navigate } from '../lib/util';
import { Icon, type IconName } from './ui';

const tabs: { path: string; label: string; icon: IconName }[] = [
  { path: '/', label: 'Менің күнім', icon: 'home' },
  { path: '/sections', label: 'Секциялар', icon: 'grid' },
];

export default function BottomNav({ path, badge }: { path: string; badge?: string }) {
  return (
    <nav
      aria-label="Негізгі мәзір"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <div className="mx-auto grid max-w-md grid-cols-2">
        {tabs.map((t) => {
          const active = path === t.path;
          return (
            <a
              key={t.path}
              href={t.path}
              aria-current={active ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                if (!active) navigate(t.path);
              }}
              className={`tap relative flex min-h-16 flex-col items-center justify-center gap-1 text-[13px] font-semibold ${
                active ? 'text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              {/* current tab: a gold bar on top, plus a filled icon chip */}
              {active && <span aria-hidden className="foil-bg absolute inset-x-8 top-0 h-[3px] rounded-b-full" />}
              <span className={`flex h-7 w-12 items-center justify-center rounded-full ${active ? 'bg-gold-200' : ''}`}>
                <Icon name={t.icon} className="size-5" />
              </span>
              <span>
                {t.label}
                {t.path === '/sections' && badge && (
                  <span className="ml-1 rounded-full bg-leaf-50 px-1.5 py-px text-[11px] text-leaf-700">{badge}</span>
                )}
              </span>
            </a>
          );
        })}
      </div>
    </nav>
  );
}
