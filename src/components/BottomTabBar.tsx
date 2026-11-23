// Phone navigation: a bottom tab bar, where thumbs already are. Shown only
// below the tablet breakpoint; wider screens (including unfolded foldables)
// use the top navigation instead.
import * as stylex from '@stylexjs/stylex';
import type {ComponentType, SVGProps} from 'react';
import {
  Squares2X2Icon as HomeOutline,
  MagnifyingGlassIcon as BlockOutline,
  ScaleIcon as LeaseOutline,
  BookmarkIcon as GuideOutline,
  Cog6ToothIcon as InsightsOutline,
} from '@heroicons/react/24/outline';
import {
  Squares2X2Icon as HomeSolid,
  MagnifyingGlassIcon as BlockSolid,
  ScaleIcon as LeaseSolid,
  BookmarkIcon as GuideSolid,
  Cog6ToothIcon as InsightsSolid,
} from '@heroicons/react/24/solid';
import {useApp, type Route} from '../state';

type IconT = ComponentType<SVGProps<SVGSVGElement>>;
const TABS: {id: Route; label: string; outline: IconT; solid: IconT}[] = [
  {id: 'overview', label: 'Overview', outline: HomeOutline, solid: HomeSolid},
  {id: 'explore', label: 'Explore', outline: BlockOutline, solid: BlockSolid},
  {id: 'compare', label: 'Compare', outline: LeaseOutline, solid: LeaseSolid},
  {id: 'saved', label: 'Saved', outline: GuideOutline, solid: GuideSolid},
  {id: 'settings', label: 'Settings', outline: InsightsOutline, solid: InsightsSolid},
];

const PHONE = '@media (max-width: 767px)';

const styles = stylex.create({
  bar: {
    display: {default: 'none', [PHONE]: 'grid'},
    gridTemplateColumns: 'repeat(5, 1fr)',
    // A floating bar inset from the screen edges, lined up with the cards.
    position: 'fixed',
    insetInlineStart: 'max(24px, env(safe-area-inset-left, 0px))',
    insetInlineEnd: 'max(24px, env(safe-area-inset-right, 0px))',
    insetBlockEnd: 'calc(10px + env(safe-area-inset-bottom, 0px))',
    zIndex: 900,
    paddingBlock: 4,
    paddingInline: 4,
    borderRadius: 24,
    // Liquid glass: translucent fill, a bright rim on top, soft depth below.
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -1px 0 rgba(28,43,58,0.05), 0 10px 30px -8px rgba(28,43,58,0.25), 0 2px 6px rgba(28,43,58,0.08)',
    border: '1px solid rgba(255,255,255,0.7)',
    backgroundColor: {
      default: 'rgba(255,255,255,0.82)',
      '@media (prefers-color-scheme: dark)': 'rgba(28,28,30,0.82)',
      '@media (prefers-reduced-transparency: reduce)': '#ffffff',
    },
    backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 60%)',
    backdropFilter: {default: 'saturate(180%) blur(28px)', '@media (prefers-reduced-transparency: reduce)': 'none'},
    WebkitBackdropFilter: {default: 'saturate(180%) blur(28px)', '@media (prefers-reduced-transparency: reduce)': 'none'},
  },
  tab: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 48,
    borderRadius: 20,
    textDecoration: 'none',
    color: 'var(--color-text-secondary, #6e6e73)',
    fontSize: 11,
    fontWeight: 500,
    letterSpacing: '0.01em',
    WebkitTapHighlightColor: 'transparent',
    transitionProperty: 'transform, color, background-color, box-shadow',
    transitionDuration: '220ms',
    transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    ':active': {transform: 'scale(0.9)'},
    ':focus-visible': {outline: '2px solid var(--focus-outline-color, #2A6496)', outlineOffset: 2},
  },
  // The selected tab sits in a small lens of tinted glass.
  selected: {
    color: 'var(--color-text-accent, #2A6496)',
    backgroundColor: 'rgba(42,100,150,0.12)',
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.6), inset 0 0 0 0.5px rgba(42,100,150,0.12)',
  },
  icon: {width: 22, height: 22},
});

export function BottomTabBar() {
  const {route} = useApp();
  return (
    <nav aria-label="Main navigation" {...stylex.props(styles.bar)}>
      {TABS.map(t => {
        const isSel = t.id === route || (t.id === 'overview' && (route === 'trends' || route === 'transactions'));
        const Icon = isSel ? t.solid : t.outline;
        return (
          <a key={t.id} href={`#/${t.id}`} aria-current={isSel ? 'page' : undefined} {...stylex.props(styles.tab, isSel && styles.selected)}>
            <Icon aria-hidden {...stylex.props(styles.icon)} />
            {t.label}
          </a>
        );
      })}
    </nav>
  );
}
