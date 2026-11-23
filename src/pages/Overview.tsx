import {useEffect, useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, LabelList} from 'recharts';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid, GridSpan} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Badge} from '@astryxdesign/core/Badge';
import {Link} from '@astryxdesign/core/Link';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Icon} from '@astryxdesign/core/Icon';
import {Selector} from '@astryxdesign/core/Selector';
import {ArrowTrendingUpIcon, ArrowTrendingDownIcon, ArrowRightIcon} from '@heroicons/react/20/solid';
import {useApp, RANGES, type RangeId} from '../state';
import {apiUrl, useApi, sgd, sgdK, num, pct, monthName, titleCase, type Dashboard, type DashTown} from '../api';
import {PriceMap} from '../components/PriceMap';
import {TrendChart} from '../components/TrendChart';
import {Estimator} from '../components/Estimator';
import {TransactionsTable} from './Transactions';
import {C, BarHover, ChartTip, SERIES, axisTick, Panel, CardSkeleton, ErrorNote, EmptyState, HelpTerm, SectionTitle, useIsCompact} from '../components/common';

const styles = stylex.create({
  mascot: {width: 112, height: 112, display: 'block'},
  fill: {height: '100%'},
  swatch: (color: string) => ({width: 12, height: 12, borderRadius: 3, backgroundColor: color, flexShrink: 0}),
  list: {margin: 0, paddingInlineStart: 18, display: 'flex', flexDirection: 'column', gap: 8},
  locked: {position: 'relative', minHeight: 520},
  blurred: {
    filter: 'blur(9px) saturate(0.9)',
    opacity: 0.75,
    cursor: 'pointer',
    userSelect: 'none',
    // fade the bottom so the preview trails off
    maskImage: 'linear-gradient(180deg, #000 55%, transparent 100%)',
    WebkitMaskImage: 'linear-gradient(180deg, #000 55%, transparent 100%)',
  },
  noPointer: {pointerEvents: 'none'},
  // Lets clicks around the card reach the blurred cards underneath.
  overlay: {position: 'absolute', inset: 0, paddingInline: 16, pointerEvents: 'none'},
  cta: {
    pointerEvents: 'auto',
    width: '100%',
    maxWidth: 460,
    backgroundColor: 'var(--hdb-glass-card)',
    backdropFilter: 'saturate(180%) blur(20px)',
    WebkitBackdropFilter: 'saturate(180%) blur(20px)',
    boxShadow: 'var(--hdb-glass-card-shadow)',
  },
});

// Sample flat-type mix for the blurred preview. Visitors never receive the
// real figures for locked cards, so nothing real is hidden under the blur.
const SAMPLE_FLAT_TYPES = [
  {flatType: '4 ROOM', count: 4200}, {flatType: '5 ROOM', count: 3100}, {flatType: '3 ROOM', count: 2900},
  {flatType: 'EXECUTIVE', count: 900}, {flatType: '2 ROOM', count: 400},
];

const LOCKED_FEATURES = ['Market trends and a 12-month outlook', 'Every transaction, sortable', 'Fair price estimator', 'Block-by-block history', 'Compare towns side by side', 'Save homes and your towns'];

function LockedPreview({d, cols}: {d: Dashboard; cols: number}) {
  const sample: Dashboard = {...d, flatTypes: SAMPLE_FLAT_TYPES};
  const span = (n: number) => Math.min(n, cols);
  return (
    <VStack xstyle={styles.locked}>
      {/* Clicking anywhere on the blurred cards leads to a free account. */}
      <VStack xstyle={styles.blurred} aria-hidden onClick={() => (window.location.hash = '#/signup?next=%2Ftrends')}>
        <VStack xstyle={styles.noPointer} inert>
        <Grid columns={cols} gap={4}>
          <GridSpan columns={1} rows={cols > 1 ? 2 : undefined}><InsightsCard d={sample} /></GridSpan>
          <GridSpan columns={span(2)}><TrendCard d={sample} /></GridSpan>
          <GridSpan columns={span(2)}><VolumeCard d={sample} /></GridSpan>
          <GridSpan columns={cols === 2 ? 2 : 1}><FlatTypeCard d={sample} /></GridSpan>
        </Grid>
        </VStack>
      </VStack>
      <VStack hAlign="center" vAlign="center" xstyle={styles.overlay}>
        <Card padding={6} xstyle={styles.cta}>
          <VStack gap={4}>
            <VStack gap={2}>
              <Heading level={2} type="display-3">See the full picture, free</Heading>
              <Text color="secondary">Create a free account to unlock everything on HDB Price Insights.</Text>
            </VStack>
            <ul {...stylex.props(styles.list)}>
              {LOCKED_FEATURES.map(f => <li key={f}><Text>{f}</Text></li>)}
            </ul>
            <VStack gap={2}>
              <Button label="Create a free account" variant="primary" size="lg" width="100%" onClick={() => (window.location.hash = '#/signup?next=%2Ftrends')} />
              <Button label="I already have an account" variant="ghost" width="100%" onClick={() => (window.location.hash = '#/login?next=%2Ftrends')} />
            </VStack>
          </VStack>
        </Card>
      </VStack>
    </VStack>
  );
}

function scope(town: string, flatType: string) {
  return `${flatType ? titleCase(flatType) : 'All'} flats in ${town ? titleCase(town) : 'Singapore'}`;
}
function rangeText(d: Dashboard) {
  return `${monthName(d.range.from)} to ${monthName(d.range.to)}`;
}

function ChangePill({value, label}: {value: number | null; label: string}) {
  if (value == null) return <Text type="supporting" color="secondary">No earlier period to compare</Text>;
  const isUp = value >= 0;
  return (
    <HStack gap={1} vAlign="center">
      <Icon icon={isUp ? ArrowTrendingUpIcon : ArrowTrendingDownIcon} size="sm" color={isUp ? 'success' : 'warning'} />
      <Text type="supporting" weight="semibold">{pct(value)}</Text>
      <Text type="supporting" color="secondary">{label}</Text>
    </HStack>
  );
}

/** Plain-language summary written by rules from the numbers on screen. */
function InsightsCard({d}: {d: Dashboard}) {
  const {town, flatType} = useApp();
  const k = d.kpi;
  const towns = d.towns.filter(t => t.count >= 10);
  const priciest = towns[0];
  const cheapest = towns[towns.length - 1];
  const riser = [...towns].filter(t => t.changePsm != null).sort((a, b) => (b.changePsm ?? 0) - (a.changePsm ?? 0))[0];
  const total = d.flatTypes.reduce((a, f) => a + f.count, 0);
  const common = d.flatTypes[0];
  const lines: string[] = [];
  if (k.medianPrice) {
    lines.push(`${scope(town, flatType)} sold for a median of ${sgd(k.medianPrice)} from ${rangeText(d)}${k.changePrice != null ? `, ${k.changePrice >= 0 ? 'up' : 'down'} ${Math.abs(k.changePrice).toFixed(1)}% on the ${d.range.months} months before` : ''}.`);
  }
  if (priciest && cheapest && priciest !== cheapest) {
    lines.push(`Per m², ${titleCase(priciest.town)} is the priciest town (${sgd(priciest.medianPsm)}) and ${titleCase(cheapest.town)} the most affordable (${sgd(cheapest.medianPsm)}).`);
  }
  if (riser && riser.changePsm != null && riser.changePsm > 0) lines.push(`${titleCase(riser.town)} rose fastest, ${pct(riser.changePsm)} per m² on the previous period.`);
  if (common && total) lines.push(`${titleCase(common.flatType)} flats made up ${Math.round((common.count / total) * 100)}% of sales${town ? ` in ${titleCase(town)}` : ''}.`);
  return (
    <Card variant="orange" padding={6} xstyle={styles.fill}>
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="start" gap={3}>
          <VStack gap={1}>
            <Heading level={2} accessibilityLevel={2}>Your HDB Insights</Heading>
            <Text type="supporting" color="secondary">{rangeText(d)}</Text>
          </VStack>
          <img src="/mascot-192.png" alt="" width={112} height={112} {...stylex.props(styles.mascot)} />
        </HStack>
        {lines.length ? (
          <ul {...stylex.props(styles.list)}>
            {lines.map(l => <li key={l}><Text>{l}</Text></li>)}
          </ul>
        ) : (
          <Text color="secondary">Not enough sales for these filters yet. Try a wider date range.</Text>
        )}
        <Text type="supporting" color="secondary">Written by simple rules from the figures on this page, not by AI.</Text>
        <HStack>
          <Button label="Explore insights" variant="primary" icon={<Icon icon={ArrowRightIcon} size="sm" />} onClick={() => (window.location.hash = '#/trends')} />
        </HStack>
      </VStack>
    </Card>
  );
}

function KpiCard({d: pageData}: {d: Dashboard}) {
  const {meta, town, flatType, from, to} = useApp();
  const [type, setType] = useState(flatType);
  useEffect(() => setType(flatType), [flatType]);
  const own = useApi<Dashboard>(type !== flatType && from ? apiUrl('dashboard', {town, flatType: type, from, to}) : null);
  const d = type !== flatType && own.data ? own.data : pageData;
  const k = d.kpi;
  const bars = d.monthly.slice(-12).map(m => ({month: m.month, v: m.medianPrice}));
  const types = [{value: 'ALL', label: 'All flat types'}, ...(meta?.flatTypes ?? []).map(t => ({value: t, label: titleCase(t)}))];
  return (
    <Card padding={6} xstyle={styles.fill}>
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
          <HStack gap={1} vAlign="center">
            <Text weight="semibold">Median Resale Price</Text>
            <HelpTerm topic="median" />
          </HStack>
          <Selector label="Flat type for median price" isLabelHidden size="sm" width={160} options={types}
            value={type || 'ALL'} onChange={v => setType(!v || v === 'ALL' ? '' : v)} isLoading={!meta || own.isLoading} />
        </HStack>
        {own.error && type !== flatType && <ErrorNote message={own.error} onRetry={() => setType(flatType)} />}
        <Text as="p" type="display-2" weight="normal">{sgd(k.medianPrice)}</Text>
        <ChangePill value={k.changePrice} label={d.prevRange ? `vs ${monthName(d.prevRange.from)} – ${monthName(d.prevRange.to)}` : ''} />
        <ResponsiveContainer width="100%" height={72}>
          <BarChart data={bars} margin={{top: 4, right: 0, left: 0, bottom: 0}}>
            <XAxis dataKey="month" hide />
            <YAxis hide domain={['dataMin - 20000', 'dataMax']} />
            <Tooltip cursor={<BarHover />} content={({active, payload}) => active && payload?.length ? (
              <ChartTip label={monthName(String(payload[0].payload.month))} value={sgd(payload[0].payload.v)} detail="Median resale price" />
            ) : null} />
            <Bar dataKey="v" fill={C.primary} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
        <Text type="supporting" color="secondary">{type ? titleCase(type) : 'All flat types'}{town ? ` in ${titleCase(town)}` : ''} · monthly median, last {bars.length} months · {num(k.count)} sales</Text>
        <Card variant="muted" padding={3}>
          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Median price per m²</Text>
              <Text weight="semibold">{sgd(k.medianPsm)} / m²</Text>
            </VStack>
            <Text type="supporting" color="secondary">{pct(k.changePsm)}</Text>
          </HStack>
        </Card>
      </VStack>
    </Card>
  );
}

function TrendCard({d}: {d: Dashboard}) {
  const {range, setRange} = useApp();
  const [metric, setMetric] = useState<'price' | 'psm'>('price');
  return (
    <Card variant="blue" padding={6} xstyle={styles.fill}>
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <Heading level={2} accessibilityLevel={2}>Resale Price Trend</Heading>
          <HStack gap={2} wrap="wrap">
            <SegmentedControl label="Measure" value={metric} onChange={v => setMetric(v as 'price' | 'psm')} size="sm">
              <SegmentedControlItem value="price" label="Price" />
              <SegmentedControlItem value="psm" label="Per m²" />
            </SegmentedControl>
            <SegmentedControl label="Period" value={range} onChange={v => setRange(v as RangeId)} size="sm">
              {RANGES.map(r => <SegmentedControlItem key={r.id} value={r.id} label={r.short} />)}
            </SegmentedControl>
          </HStack>
        </HStack>
        <TrendChart
          height={260}
          label={metric === 'psm' ? 'Median price per m²' : 'Median resale price'}
          metric={metric}
          rows={d.monthly.map(p => ({month: p.month, value: metric === 'psm' ? p.medianPsm : p.medianPrice, count: p.count}))}
        />
      </VStack>
    </Card>
  );
}

function km(a: [number, number], b: [number, number]) {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
function nearestTowns(towns: DashTown[], of: DashTown, n: number) {
  if (!of.latLng) return [];
  const here = of.latLng;
  return towns.filter(t => t.town !== of.town && t.latLng).map(t => ({t, dist: km(here, t.latLng!)})).sort((a, b) => a.dist - b.dist).slice(0, n);
}

function TownCompareCard({d}: {d: Dashboard}) {
  const {town} = useApp();
  const mine = town ? d.towns.find(t => t.town === town) : undefined;
  const near = mine ? nearestTowns(d.towns, mine, 5) : [];
  const isNearby = !!mine && near.length > 0;
  const picked = isNearby ? [mine, ...near.map(x => x.t)] : d.towns.slice(0, 5);
  const distOf = new Map(near.map(x => [x.t.town, x.dist]));
  const rows = picked.map(t => ({name: titleCase(t.town), v: t.medianPsm, isMine: t.town === town, count: t.count, dist: distOf.get(t.town)}));
  return (
    <Card padding={6} xstyle={styles.fill}>
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center">
          <Heading level={2} accessibilityLevel={2}>{isNearby ? 'Nearby town comparison' : 'Town Comparison'}</Heading>
          <Link href="#/compare">All towns</Link>
        </HStack>
        <Text type="supporting" color="secondary">{isNearby ? `${titleCase(mine.town)} next to the 5 towns closest to it on the map, by median price per m² from ${rangeText(d)}. "Closest" means the shortest straight-line distance between town centres, so these are the neighbouring towns most buyers weigh up together.` : 'Top towns by median price per m². Pick your town at the top to compare it with the 5 towns around it.'}</Text>
        {rows.length === 0 ? <EmptyState title="No sales in this range" /> : (
          <ResponsiveContainer width="100%" height={36 * rows.length + 16}>
            <BarChart data={rows} layout="vertical" margin={{top: 0, right: 64, left: 0, bottom: 0}}>
              <XAxis type="number" hide domain={[0, 'dataMax']} />
              <YAxis type="category" dataKey="name" tick={axisTick} axisLine={false} tickLine={false} width={124} />
              <Tooltip cursor={<BarHover />} content={({active, payload}) => active && payload?.length ? (
                <ChartTip label={payload[0].payload.name} value={`${sgd(payload[0].payload.v)} per m²`} detail={`${num(payload[0].payload.count)} sales${payload[0].payload.dist != null ? ` · ${payload[0].payload.dist.toFixed(1)} km away` : ''}`} />
              ) : null} />
              <Bar dataKey="v" radius={[0, 4, 4, 0]} isAnimationActive={false} barSize={20}>
                {rows.map(r => <Cell key={r.name} fill={r.isMine ? C.primary : C.peachFill} />)}
                <LabelList dataKey="v" position="right" formatter={(v: unknown) => sgd(Number(v))} fill={C.text} fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
        <HStack gap={3} wrap="wrap">
          <HStack gap={1} vAlign="center"><span {...stylex.props(styles.swatch(C.peachFill))} /><Text type="supporting" color="secondary">{isNearby ? 'Nearby towns' : 'Top towns'}</Text></HStack>
          <HStack gap={1} vAlign="center"><span {...stylex.props(styles.swatch(C.primary))} /><Text type="supporting" color="secondary">Your town</Text></HStack>
        </HStack>
      </VStack>
    </Card>
  );
}

function VolumeCard({d}: {d: Dashboard}) {
  const isCompact = useIsCompact(767);
  const data = d.monthly.map(m => ({month: m.month, count: m.count}));
  const total = data.reduce((a, m) => a + m.count, 0);
  const busiest = data.reduce((a, m) => (m.count > a.count ? m : a), data[0]);
  return (
    <Card padding={6} xstyle={styles.fill}>
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <Heading level={2} accessibilityLevel={2}>Transaction Volume</Heading>
          <Badge label={`${num(total)} sales`} />
        </HStack>
        <Text type="supporting" color="secondary">
          Flats sold each month, {rangeText(d)}.{busiest ? ` Busiest: ${monthName(busiest.month)} (${num(busiest.count)}).` : ''}
        </Text>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{top: 8, right: 8, left: 0, bottom: 0}}>
            <CartesianGrid vertical={false} stroke={C.grid} />
            <XAxis dataKey="month" tickFormatter={(v: string) => monthName(v)} tick={axisTick} axisLine={false} tickLine={false} minTickGap={isCompact ? 40 : 56} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} allowDecimals={false} />
            <Tooltip cursor={<BarHover />} content={({active, payload}) => active && payload?.length ? (
              <ChartTip label={monthName(String(payload[0].payload.month))} value={`${num(payload[0].payload.count)} sales`} />
            ) : null} />
            <Bar dataKey="count" fill={C.sky} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </VStack>
    </Card>
  );
}

function FlatTypeCard({d}: {d: Dashboard}) {
  const total = d.flatTypes.reduce((a, f) => a + f.count, 0);
  const main = d.flatTypes.slice(0, 4);
  const rest = d.flatTypes.slice(4).reduce((a, f) => a + f.count, 0);
  const rows = [...main.map((f, i) => ({name: titleCase(f.flatType), count: f.count, color: SERIES[i]})), ...(rest ? [{name: 'Other', count: rest, color: '#A7B3BF'}] : [])];
  return (
    <Card padding={6} xstyle={styles.fill}>
      <VStack gap={3}>
        <Heading level={2} accessibilityLevel={2}>Flat Type Distribution</Heading>
        <Text type="supporting" color="secondary">Share of sales by flat type, {rangeText(d)}.</Text>
        {total === 0 ? <EmptyState title="No sales in this range" /> : (
          <>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={rows} dataKey="count" nameKey="name" innerRadius="58%" outerRadius="90%" paddingAngle={2} stroke="var(--hdb-pie-gap)" strokeWidth={2} isAnimationActive={false}>
                  {rows.map(r => <Cell key={r.name} fill={r.color} />)}
                </Pie>
                <Tooltip content={({active, payload}) => active && payload?.length ? (
                  <ChartTip label={String(payload[0].name)} value={`${Math.round((Number(payload[0].value) / total) * 100)}%`} detail={`${num(Number(payload[0].value))} sales`} />
                ) : null} />
              </PieChart>
            </ResponsiveContainer>
            <VStack gap={2} as="ul" aria-label="Flat type legend">
              {rows.map(r => (
                <HStack key={r.name} as="li" hAlign="between" vAlign="center" gap={2}>
                  <HStack gap={2} vAlign="center"><span {...stylex.props(styles.swatch(r.color))} /><Text type="supporting">{r.name}</Text></HStack>
                  <Text type="supporting" color="secondary">{num(r.count)} · {Math.round((r.count / total) * 100)}%</Text>
                </HStack>
              ))}
            </VStack>
          </>
        )}
      </VStack>
    </Card>
  );
}

/** `isPreview`: the free page for visitors who aren't signed in. */
export default function OverviewPage({isPreview = false}: {isPreview?: boolean}) {
  const {town, flatType, from, to} = useApp();
  const isPhone = useIsCompact(767);
  const isTablet = useIsCompact(1100);
  const cols = isPhone ? 1 : isTablet ? 2 : 3;
  const span = (n: number) => Math.min(n, cols);
  const [retry, setRetry] = useState(0);
  const url = from ? apiUrl('dashboard', {town, flatType, from, to, r: retry || undefined}) : null;
  const {data: d, error} = useApi<Dashboard>(url);

  return (
    <VStack gap={6}>
      <Panel order={0}>
        <PriceMap />
      </Panel>

      {error ? <ErrorNote message={error} onRetry={() => setRetry(r => r + 1)} /> : !d ? (
        <Grid columns={cols} gap={4}>
          {Array.from({length: 6}, (_, i) => <Card key={i} padding={6}><CardSkeleton lines={3} chartHeight={120} /></Card>)}
        </Grid>
      ) : d.kpi.count === 0 ? (
        <Panel><EmptyState title="No sales match these filters" hint="Try a wider date range, another flat type, or all towns." /></Panel>
      ) : isPreview ? (
        <VStack gap={6}>
          <Grid columns={isPhone ? 1 : 2} gap={4}>
            <KpiCard d={d} />
            <TownCompareCard d={d} />
          </Grid>
          <LockedPreview d={d} cols={cols} />
        </VStack>
      ) : (
        <Grid columns={cols} gap={4}>
          <GridSpan columns={1} rows={cols > 1 ? 2 : undefined}><InsightsCard d={d} /></GridSpan>
          <KpiCard d={d} />
          <TownCompareCard d={d} />
          <GridSpan columns={span(2)}><TrendCard d={d} /></GridSpan>
          <GridSpan columns={span(2)}><VolumeCard d={d} /></GridSpan>
          <GridSpan columns={cols === 2 ? 2 : 1}><FlatTypeCard d={d} /></GridSpan>
        </Grid>
      )}

      {!isPreview && <Estimator />}

      {!isPreview && <Panel order={6}>
        <VStack gap={4}>
          <SectionTitle title="Recent Transactions" />
          <Text color="secondary">The 20 most recent sales that match your filters.</Text>
          <TransactionsTable pageSize={5} latest={20} isCompactCard />
        </VStack>
      </Panel>}
    </VStack>
  );
}
