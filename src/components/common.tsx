import {useEffect, useState} from 'react';
import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {QuestionMarkCircleIcon, InformationCircleIcon, ArrowRightIcon} from '@heroicons/react/24/outline';
import {Icon} from '@astryxdesign/core/Icon';
import {Popover} from '@astryxdesign/core/Popover';
import {Link} from '@astryxdesign/core/Link';
import {topicById} from '../content/glossary';

// Chart colours: sky blue and facade peach on cloud white, with a slate
// neutral. Strokes and bars use the deeper shade of each colour so marks
// reach 3:1 on white; the pale shades are for fills behind labelled data.
export const C = {
  primary: '#2A6496', // deep sky (primary series, 6.3:1 on white)
  sky: '#4486C0', // sky blue, deepened for lines and bars
  slate: '#5B6B7A', // neutral series
  peach: '#A9663C', // facade peach, deepened
  skyFill: '#9BC8EF',
  peachFill: '#D9A17C',
  // These follow light/dark mode: see the --hdb-chart-* tokens in globals.css.
  text: 'var(--hdb-chart-text)',
  grid: 'var(--hdb-chart-grid)',
  axis: 'var(--hdb-chart-axis)',
  hover: 'var(--hdb-chart-hover)',
};
export const axisTick = {fontSize: 12, fill: C.axis};

/**
 * Hover highlight for bar charts: a soft, rounded tint behind the bar under
 * the pointer, in place of Recharts' default flat grey slab. Use as
 * <Tooltip cursor={<BarHover />} />.
 */
export function BarHover(props: {x?: number; y?: number; width?: number; height?: number}) {
  const {x = 0, y = 0, width = 0, height = 0} = props;
  const pad = 3;
  return (
    <rect
      x={x - pad} y={y - pad} width={Math.max(0, width + pad * 2)} height={Math.max(0, height + pad * 2)}
      rx={8} ry={8} fill={C.hover} stroke="var(--hdb-chart-hover-edge)" strokeWidth={1} pointerEvents="none"
    />
  );
}

/**
 * Chart tooltip: a small frosted card with a quiet label on top and the
 * figure underneath, the same in light and dark mode.
 */
export function ChartTip({label, value, detail}: {label: ReactNode; value: ReactNode; detail?: ReactNode}) {
  return (
    <div {...stylex.props(styles.chartTip)} role="status">
      <span {...stylex.props(styles.tipLabel)}>{label}</span>
      <span {...stylex.props(styles.tipValue)}>{value}</span>
      {detail ? <span {...stylex.props(styles.tipDetail)}>{detail}</span> : null}
    </div>
  );
}
/** Four categorical series: deep sky, peach, slate, sky. */
export const SERIES = [C.primary, C.peach, C.slate, C.sky];

/** Sequential scale (pale sky → sky → deep navy). */
const SEQ = ['#D3E6F7', '#C3DCF3', '#9BC8EF', '#6FA8DC', '#4486C0', '#2A6496', '#1C4468'];
export function seqColor(t: number) {
  const i = Math.max(0, Math.min(SEQ.length - 1, Math.round(t * (SEQ.length - 1))));
  return SEQ[i];
}
export const SEQ_SCALE = SEQ;
/** Diverging scale for % change: peach (falls) → pale → sky (rises). */
const DIV = ['#A9663C', '#D9A17C', '#F1DDCC', '#EEF2F5', '#9BC8EF', '#4486C0', '#1C4468'];
export function divColor(pctChange: number, maxAbs: number) {
  const t = Math.max(-1, Math.min(1, pctChange / Math.max(1, maxAbs)));
  return DIV[Math.round((t + 1) * 3)];
}
export const DIV_SCALE = DIV;

/**
 * Price increase scale for the map: green below a 50% rise, orange above it,
 * pale sand at exactly 50%. Colours blend smoothly with the percentage, from 0%
 * (or any fall) at the green end to 100% or more at the orange end.
 */
export const GROWTH_MID = 50;
export const GROWTH_MAX = 100;
export const GROWTH_STOPS = ['#1E7A4C', '#4E9F70', '#A3D1B3', '#E8DCC0', '#F3BE93', '#E0874A', '#B4561A'];
export function growthColor(pctChange: number) {
  const t = Math.max(0, Math.min(1, pctChange / GROWTH_MAX)) * (GROWTH_STOPS.length - 1);
  const i = Math.min(GROWTH_STOPS.length - 2, Math.floor(t));
  const f = t - i;
  const a = parseInt(GROWTH_STOPS[i].slice(1), 16), b = parseInt(GROWTH_STOPS[i + 1].slice(1), 16);
  const mix = (sh: number) => Math.round(((a >> sh) & 255) * (1 - f) + ((b >> sh) & 255) * f);
  return `#${((mix(16) << 16) | (mix(8) << 8) | mix(0)).toString(16).padStart(6, '0')}`;
}
/** Text colour that reads on a given scale colour. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return lum < 0.55 ? '#FFFFFF' : '#1C2B3A';
}

// One calm motion for the whole site: content rises into place when a page
// opens, one panel after another, so the eye follows the page top to bottom.
const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const styles = stylex.create({
  chartTip: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    minWidth: 120,
    paddingBlock: 8,
    paddingInline: 12,
    borderRadius: 12,
    backgroundColor: 'var(--hdb-tip-bg)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--hdb-tip-border)',
    boxShadow: 'var(--hdb-tip-shadow)',
    backdropFilter: 'saturate(180%) blur(16px)',
    WebkitBackdropFilter: 'saturate(180%) blur(16px)',
    fontFamily: 'inherit',
    pointerEvents: 'none',
  },
  tipLabel: {fontSize: 12, lineHeight: '16px', fontWeight: 500, color: 'var(--hdb-tip-label)', letterSpacing: '0.01em'},
  tipValue: {fontSize: 15, lineHeight: '20px', fontWeight: 600, color: 'var(--hdb-tip-value)', fontVariantNumeric: 'tabular-nums'},
  tipDetail: {fontSize: 12, lineHeight: '16px', color: 'var(--hdb-tip-label)', fontVariantNumeric: 'tabular-nums'},
  reveal: (delayMs: number) => ({
    animationName: {default: rise, '@media (prefers-reduced-motion: reduce)': 'none'},
    animationDuration: '480ms',
    animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
    animationFillMode: 'both',
    animationDelay: `${delayMs}ms`,
  }),
  nextCard: {
    textDecoration: 'none',
    color: 'inherit',
    display: 'block',
    borderRadius: 16,
    transitionProperty: 'transform, box-shadow',
    transitionDuration: '260ms',
    transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    boxShadow: {default: '0 1px 2px rgba(28,43,58,0.04)', ':hover': '0 16px 36px -14px rgba(28,43,58,0.22)'},
    transform: {default: 'none', ':hover': 'translateY(-2px)', ':active': 'scale(0.98)'},
    ':focus-visible': {outline: '2px solid var(--focus-outline-color, #2A6496)', outlineOffset: 3},
    '@media (prefers-reduced-motion: reduce)': {transitionDuration: '0ms'},
  },
  center: {minHeight: 160},
  tip: {maxWidth: 340},
  panel: {
    // Depth: a bright top rim and a soft, wide shadow, so cards float above the page.
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.8), 0 1px 2px rgba(28,43,58,0.04), 0 12px 32px -16px rgba(28,43,58,0.14)',
    // tighter inside on narrow phones (e.g. a foldable's cover screen)
    padding: {default: null, '@media (max-width: 480px)': 16},
    minWidth: 0,
  },
});

/** True on narrow screens (phones and folded foldables). */
export function useIsCompact(maxWidth = 600) {
  const query = `(max-width: ${maxWidth}px)`;
  const [is, setIs] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setIs(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return is;
}

/** A grouped white panel on the light page, like an inset grouped list. */
export function Panel({children, order = 0, variant = 'default', xstyle}: {children: ReactNode; order?: number; variant?: 'default' | 'green' | 'blue' | 'orange'; xstyle?: stylex.StyleXStyles}) {
  return (
    <Card padding={6} variant={variant} xstyle={[styles.panel, styles.reveal(80 + order * 70), xstyle]}>
      {children}
    </Card>
  );
}

/**
 * A large, tappable "what to do next" card at the end of a section or page.
 * It is how the site walks people from one question to the next.
 */
export function NextStep({href, eyebrow, title, description, order = 0}: {href: string; eyebrow: string; title: string; description?: string; order?: number}) {
  return (
    <a href={href} {...stylex.props(styles.nextCard, styles.reveal(80 + order * 70))}>
      <Card padding={5} variant="green">
        <HStack hAlign="between" vAlign="center" gap={4}>
          <VStack gap={1}>
            <Text type="supporting" color="secondary">{eyebrow}</Text>
            <Heading level={3} accessibilityLevel={2}>{title}</Heading>
            {description && <Text color="secondary">{description}</Text>}
          </VStack>
          <Icon icon={ArrowRightIcon} size="md" color="accent" />
        </HStack>
      </Card>
    </a>
  );
}

/** A quiet one-line note (instead of a loud banner) for caveats. */
export function Note({children}: {children: ReactNode}) {
  return (
    <HStack gap={2} vAlign="start">
      <Icon icon={InformationCircleIcon} size="sm" color="secondary" />
      <Text type="supporting" color="secondary">{children}</Text>
    </HStack>
  );
}

/** A headline number tile. */
export function StatTile({label, value, hint, topic}: {label: string; value: ReactNode; hint?: ReactNode; topic?: string}) {
  return (
    <Card variant="muted">
      <VStack gap={1}>
        <HStack gap={1} vAlign="center">
          <Text type="supporting" color="secondary">{label}</Text>
          {topic && <HelpTerm topic={topic} />}
        </HStack>
        <Heading level={2} accessibilityLevel={3}>{value}</Heading>
        {hint && <Text type="supporting" color="secondary">{hint}</Text>}
      </VStack>
    </Card>
  );
}

/** Small "?" button that shows a plain explanation of a term in a popover. */
export function HelpTerm({topic, label}: {topic: string; label?: string}) {
  const t = topicById(topic);
  if (!t) return null;
  const content = (
    <VStack gap={2} xstyle={styles.tip}>
      <Text weight="semibold">{t.title}</Text>
      {t.body.map(p => (
        <Text key={p} type="supporting" display="block">{p}</Text>
      ))}
      {t.learnMore && <Link href={t.learnMore.href} isExternalLink type="supporting">{t.learnMore.label}</Link>}
    </VStack>
  );
  return (
    <Popover content={content} label={t.title} placement="below" width={340}>
      {label ? (
        <Button label={label} variant="ghost" size="sm" icon={<Icon icon={QuestionMarkCircleIcon} size="sm" />} />
      ) : (
        <Button label={`What is ${t.title}?`} isIconOnly variant="ghost" size="sm" icon={<Icon icon={QuestionMarkCircleIcon} size="sm" />} />
      )}
    </Popover>
  );
}

export function Loading({label = 'Loading'}: {label?: string}) {
  return (
    <VStack hAlign="center" vAlign="center" xstyle={styles.center}>
      <Spinner label={label} />
    </VStack>
  );
}

export function ErrorNote({message, onRetry}: {message: string; onRetry?: () => void}) {
  return (
    <Banner
      status="error"
      title="Couldn't load this"
      description={message}
      endContent={onRetry ? <Button label="Try again" size="sm" variant="secondary" onClick={onRetry} /> : undefined}
    />
  );
}

/** Card-shaped loading placeholder. */
export function CardSkeleton({lines = 3, chartHeight = 0}: {lines?: number; chartHeight?: number}) {
  return (
    <VStack gap={3} aria-hidden>
      <Skeleton width="40%" height={20} />
      {Array.from({length: lines}, (_, i) => <Skeleton key={i} width={`${90 - i * 15}%`} height={14} />)}
      {chartHeight > 0 && <Skeleton width="100%" height={chartHeight} />}
    </VStack>
  );
}

/** A friendly empty state. */
export function EmptyState({title, hint, action}: {title: string; hint?: string; action?: ReactNode}) {
  return (
    <VStack gap={2} hAlign="center" vAlign="center" xstyle={styles.center}>
      <Text weight="semibold">{title}</Text>
      {hint && <Text type="supporting" color="secondary">{hint}</Text>}
      {action}
    </VStack>
  );
}

export function PageHeader({title, description, action}: {title: string; description?: ReactNode; action?: ReactNode}) {
  return (
    <HStack hAlign="between" vAlign="end" wrap="wrap" gap={3} xstyle={styles.reveal(0)}>
      <VStack gap={1}>
        <Heading level={1} type="display-2">{title}</Heading>
        {description && <Text type="large" color="secondary">{description}</Text>}
      </VStack>
      {action}
    </HStack>
  );
}

export function SectionTitle({title, topic, action}: {title: string; topic?: string; action?: ReactNode}) {
  return (
    <HStack hAlign="between" vAlign="center" gap={2}>
      <HStack gap={1} vAlign="center">
        <Heading level={3} accessibilityLevel={2}>{title}</Heading>
        {topic && <HelpTerm topic={topic} />}
      </HStack>
      {action}
    </HStack>
  );
}
