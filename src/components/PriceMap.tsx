// Home page centrepiece: a map of Singapore with one bubble per HDB town,
// and a time slider from Jan 2017 to the latest month. Each step shows the
// 12 months of sales ending that month, so values move smoothly instead of
// jumping on thin monthly data. Areas, not individual flats: about 26
// bubbles instead of thousands of dots.
import {useEffect, useMemo, useState} from 'react';
import {MapContainer, TileLayer, CircleMarker, Tooltip, GeoJSON, Pane, Marker, useMap, useMapEvents} from 'react-leaflet';
import L from 'leaflet';
import type {FeatureCollection} from 'geojson';
import {LineChart, Line, XAxis, YAxis, ReferenceLine, ResponsiveContainer} from 'recharts';
import * as stylex from '@stylexjs/stylex';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid, GridSpan} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Slider} from '@astryxdesign/core/Slider';
import {Button} from '@astryxdesign/core/Button';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {Link} from '@astryxdesign/core/Link';
import {Divider} from '@astryxdesign/core/Divider';
import {Icon} from '@astryxdesign/core/Icon';
import {XMarkIcon, MapIcon, TableCellsIcon} from '@heroicons/react/24/solid';
import {useApp} from '../state';
import {apiUrl, useApi, sgd, sgdK, num, pct, monthLong, monthName, titleCase, type PriceMapData, type TownDetail} from '../api';
import {SEQ_SCALE, GROWTH_MID, GROWTH_MAX, seqColor, growthColor, C, CardSkeleton, ErrorNote, HelpTerm, useIsCompact} from './common';

type Metric = 'price' | 'psm' | 'change';

const styles = stylex.create({
  map: {
    width: '100%',
    height: {default: '60vh', '@media (max-width: 1023px)': 420, '@media (max-width: 767px)': 340},
    minHeight: 320,
    maxHeight: 640,
    borderRadius: 16,
    zIndex: 0,
    backgroundColor: '#EAF3FB', // sea, shown where there are no tiles
  },
  swatch: (color: string) => ({width: {default: 28, '@media (max-width: 480px)': 16}, height: 10, backgroundColor: color, display: 'inline-block'}),
  swatchFirst: {borderStartStartRadius: 5, borderEndStartRadius: 5},
  swatchLast: {borderStartEndRadius: 5, borderEndEndRadius: 5},
  month: {fontVariantNumeric: 'tabular-nums'},
  growthLegend: {width: {default: 280, '@media (max-width: 480px)': 200}},
  growthBar: {display: 'block', height: 10, borderRadius: 5, backgroundImage: 'linear-gradient(90deg, #1E7A4C, #4E9F70, #A3D1B3, #E8DCC0, #F3BE93, #E0874A, #B4561A)'},
  sticky: {position: {default: 'static', '@media (min-width: 1024px)': 'sticky'}, top: 88},
});

/**
 * Fits the view to the chosen town, or to all towns. Refits when the map
 * changes size (for example when the details panel opens beside it).
 */
function FitView({latLng, all}: {latLng: [number, number] | null; all: [number, number][]}) {
  const map = useMap();
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fit = (animate: boolean) => {
      map.invalidateSize();
      if (latLng) map.flyTo(latLng, 13, {duration: animate && !reduce ? 0.8 : 0});
      else if (all.length) map.fitBounds(all, {padding: [28, 28], animate: animate && !reduce});
    };
    fit(true);
    const ro = new ResizeObserver(() => fit(false));
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [latLng, all, map]);
  return null;
}

type AreaProps = {name: string; label: [number, number]};
type AreaFC = FeatureCollection<GeoJSON.Geometry, AreaProps>;

/**
 * Our own light base map: Singapore's land, URA planning-area outlines and
 * area names. It sits under the OpenStreetMap tiles, so the map still shows
 * Singapore and its places when the tiles can't load.
 */
function BaseMap({hasNames}: {hasNames: boolean}) {
  const land = useApi<FeatureCollection>('/geo/singapore.json');
  const areas = useApi<AreaFC>('/geo/planning-areas.json');
  const icons = useMemo(
    () => new Map((areas.data?.features ?? []).map(f => [f.properties.name, L.divIcon({className: 'hdb-area-label', html: titleCase(f.properties.name), iconSize: [120, 14], iconAnchor: [60, 7]})])),
    [areas.data],
  );
  return (
    <>
      <Pane name="land" style={{zIndex: 150}}>
        {land.data && <GeoJSON data={land.data} interactive={false} style={{color: '#CBD6E1', weight: 1, fillColor: '#FFFFFF', fillOpacity: 1}} />}
      </Pane>
      <Pane name="areas" style={{zIndex: 350, pointerEvents: 'none'}}>
        {areas.data && <GeoJSON data={areas.data} interactive={false} style={{color: '#A7B3BF', weight: 0.8, opacity: 0.7, fill: false}} />}
        {hasNames && areas.data?.features.map(f => (
          <Marker key={f.properties.name} position={f.properties.label} icon={icons.get(f.properties.name)!} interactive={false} keyboard={false} pane="areas" />
        ))}
      </Pane>
    </>
  );
}

/** Reports the zoom level, so price labels show only once there is room. */
function ZoomWatch({onZoom}: {onZoom: (z: number) => void}) {
  const map = useMapEvents({zoomend: () => onZoom(map.getZoom())});
  useEffect(() => onZoom(map.getZoom()), [map, onZoom]);
  return null;
}

function valueOf(t: PriceMapData['towns'][number], metric: Metric, i: number, base: number) {
  if (metric === 'price') return t.price[i];
  if (metric === 'psm') return t.psm[i];
  const now = t.price[i], then = t.price[base];
  return i > base && now && then ? (now / then - 1) * 100 : null;
}
function fmt(metric: Metric, v: number | null) {
  if (v == null) return '–';
  return metric === 'change' ? pct(v) : metric === 'psm' ? `${sgd(v)}/m²` : sgdK(v);
}

function Legend({metric, lo, hi}: {metric: Metric; lo: number; hi: number}) {
  const isCompact = useIsCompact(767);
  if (metric === 'change') {
    return (
      <VStack gap={2}>
        <HStack gap={3} vAlign="center" wrap="wrap">
          <Text type="supporting" weight="semibold">Price increase since 2017</Text>
          <VStack gap={1} xstyle={styles.growthLegend}>
            <span aria-hidden {...stylex.props(styles.growthBar)} />
            <HStack hAlign="between">
              <Text type="supporting" color="secondary">0% or less</Text>
              <Text type="supporting" color="secondary">{GROWTH_MID}%</Text>
              <Text type="supporting" color="secondary">{GROWTH_MAX}%+</Text>
            </HStack>
          </VStack>
        </HStack>
        <Text type="supporting" color="secondary">
          Green: rose less than {GROWTH_MID}%. Orange: rose more than {GROWTH_MID}%. The deeper the colour, the further from {GROWTH_MID}%. Grey: no 2017 price to compare. {isCompact ? 'Tap a bubble for details.' : 'Click a bubble for details.'}
        </Text>
      </VStack>
    );
  }
  const scale = SEQ_SCALE;
  return (
    <HStack gap={3} vAlign="center" wrap="wrap">
      <HStack gap={2} vAlign="center">
        <Text type="supporting" color="secondary">{fmt(metric, lo)}</Text>
        <HStack gap={0} aria-hidden>
          {scale.map((c, i) => <span key={c} {...stylex.props(styles.swatch(c), i === 0 && styles.swatchFirst, i === scale.length - 1 && styles.swatchLast)} />)}
        </HStack>
        <Text type="supporting" color="secondary">{fmt(metric, hi)}</Text>
      </HStack>
      <Text type="supporting" color="secondary">Bigger bubble = more sales. {isCompact ? 'Tap a bubble for its town and details.' : 'Hover a bubble for its town; click it for details.'}</Text>
    </HStack>
  );
}

/** `value`, once it has stopped changing for `ms`. */
function useSettled<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

function TownPanel({town, monthIdx, data, onClose}: {town: string; monthIdx: number; data: PriceMapData; onClose: () => void}) {
  const {flatType, setTown, openBlock} = useApp();
  const month = data.months[monthIdx];
  // Fetch only once the slider settles, so a drag doesn't hit the rate limit.
  const settled = useSettled(month, 350);
  const d = useApi<TownDetail>(apiUrl('town', {town, flatType, month: settled}));
  const series = data.towns.find(t => t.town === town);
  const spark = series ? data.months.map((m, i) => ({m, v: series.price[i]})) : [];
  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="start" gap={2}>
        <VStack gap={1}>
          <Heading level={3} accessibilityLevel={2}>{titleCase(town)}</Heading>
          <Text type="supporting" color="secondary">
            {flatType ? titleCase(flatType) : 'All flat types'} · 12 months to {monthName(month)}
          </Text>
        </VStack>
        <Button label="Close details" isIconOnly variant="ghost" size="sm" icon={<Icon icon={XMarkIcon} size="sm" />} onClick={onClose} />
      </HStack>
      {d.error ? <ErrorNote message={d.error} /> : !d.data ? <CardSkeleton lines={4} chartHeight={80} /> : (
        <>
          <Grid columns={2} gap={3}>
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Median resale price</Text>
              <Heading level={3} accessibilityLevel={3}>{sgd(d.data.medianPrice)}</Heading>
            </VStack>
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Median price per m²</Text>
              <Heading level={3} accessibilityLevel={3}>{sgd(d.data.medianPsm)}</Heading>
            </VStack>
            <VStack gap={0}>
              <Text type="supporting" color="secondary">Sales</Text>
              <Text weight="semibold">{num(d.data.count)}</Text>
            </VStack>
            <VStack gap={0}>
              <Text type="supporting" color="secondary">vs a year earlier · since 2017</Text>
              <Text weight="semibold">{pct(d.data.changeYear)} · {pct(d.data.changeSince2017)}</Text>
            </VStack>
          </Grid>
          {spark.length > 0 && (
            <VStack gap={1}>
              <Text type="supporting" color="secondary">Median price since Jan 2017 (12-month window)</Text>
              <ResponsiveContainer width="100%" height={90}>
                <LineChart data={spark} margin={{top: 6, right: 6, left: 6, bottom: 0}}>
                  <XAxis dataKey="m" hide />
                  <YAxis hide domain={['auto', 'auto']} />
                  <ReferenceLine x={month} stroke={C.peach} strokeDasharray="3 3" />
                  <Line type="monotone" dataKey="v" stroke={C.primary} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </VStack>
          )}
          {d.data.flatTypes.length > 0 && (
            <VStack gap={1}>
              <Text type="supporting" weight="semibold">By flat type</Text>
              {d.data.flatTypes.slice(0, 5).map(f => (
                <HStack key={f.flatType} hAlign="between" gap={2}>
                  <Text type="supporting">{titleCase(f.flatType)}</Text>
                  <Text type="supporting" color="secondary">{num(f.count)} sold · {sgd(f.medianPrice)}</Text>
                </HStack>
              ))}
            </VStack>
          )}
          {d.data.topBlocks.length > 0 && (
            <VStack gap={1}>
              <Text type="supporting" weight="semibold">Most traded blocks</Text>
              {d.data.topBlocks.map(b => (
                <HStack key={b.id} hAlign="between" gap={2}>
                  <Link href={`#/explore/${b.id}`} type="supporting">Blk {b.block} {titleCase(b.street)}</Link>
                  <Text type="supporting" color="secondary">{num(b.sales)} sold</Text>
                </HStack>
              ))}
            </VStack>
          )}
          {d.data.isPreview && (
            <Text type="supporting" color="secondary">
              <Link href="#/signup" type="supporting">Create a free account</Link> to see the most traded blocks here and every sale behind these numbers.
            </Text>
          )}
          <Divider />
          <HStack gap={2} wrap="wrap">
            <Button label="Set as my town" variant="primary" size="md" onClick={() => setTown(town)} />
            <Button label="See blocks here" size="md" onClick={() => { setTown(town); window.location.hash = '#/explore'; }} />
            <Button label="Compare towns" variant="ghost" size="md" onClick={() => (window.location.hash = '#/compare')} />
          </HStack>
          {d.data.topBlocks[0] && (
            <Text type="supporting" color="secondary">
              Tip: open <Link href={`#/explore/${d.data.topBlocks[0].id}`} type="supporting" onClick={e => { e.preventDefault(); openBlock(d.data!.topBlocks[0].id); }}>a block</Link> to see every sale and how much higher floors add.
            </Text>
          )}
        </>
      )}
    </VStack>
  );
}

export function PriceMap() {
  const {flatType, town, from, to} = useApp();
  const isCompact = useIsCompact(767);
  // Below desktop the town details open in a bottom sheet.
  const isSheet = useIsCompact(1023);
  const {data, error, isLoading} = useApi<PriceMapData>(apiUrl('map', {flatType}));
  const [metric, setMetric] = useState<Metric>('price');
  const [view, setView] = useState<'map' | 'table'>('map');
  const [idx, setIdx] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [zoom, setZoom] = useState(11);

  // The date-range filter sets the slider's start and end.
  const bounds = useMemo(() => {
    if (!data) return {lo: 0, hi: 0};
    const last = data.months.length - 1;
    const f = from ? data.months.indexOf(from) : 0;
    const t = to ? data.months.indexOf(to) : last;
    return {lo: f < 0 ? 0 : f, hi: t < 0 ? last : t};
  }, [data, from, to]);
  const cur = idx == null ? bounds.hi : Math.min(bounds.hi, Math.max(bounds.lo, idx));

  useEffect(() => setIdx(null), [bounds.lo, bounds.hi]);


  const allLatLng = useMemo(() => (data ? data.towns.map(t => t.latLng) : []), [data]);
  const scale = useMemo(() => {
    if (!data) return {lo: 0, hi: 1, maxCount: 1};
    // Fixed scale across all months, so colours show change over time.
    const all = data.towns.flatMap(t => (metric === 'psm' ? t.psm : t.price)).filter((v): v is number => v != null);
    return {
      lo: Math.min(...all),
      hi: Math.max(...all),
      maxCount: Math.max(1, ...data.towns.flatMap(t => t.count)),
    };
  }, [data, metric]);

  if (error) return <ErrorNote message={error} />;
  if (isLoading || !data) return <CardSkeleton lines={1} chartHeight={isCompact ? 340 : 480} />;

  const month = data.months[cur];
  const rows = data.towns.map(t => ({
    town: t.town,
    latLng: t.latLng,
    value: valueOf(t, metric, cur, data.baselineIndex),
    price: t.price[cur],
    psm: t.psm[cur],
    count: t.count[cur],
    change: valueOf(t, 'change', cur, data.baselineIndex),
  }));
  const shown = rows.filter(r => r.count > 0);
  const totalSales = shown.reduce((a, r) => a + r.count, 0);
  const top = [...shown].sort((a, b) => (b.price ?? 0) - (a.price ?? 0))[0];
  const riser = [...shown].filter(r => r.change != null).sort((a, b) => (b.change ?? 0) - (a.change ?? 0))[0];
  const colorFor = (v: number | null) =>
    v == null ? '#CFD8E0' : metric === 'change' ? growthColor(v) : seqColor((v - scale.lo) / Math.max(1, scale.hi - scale.lo));
  const marks = data.months
    .map((m, i) => ({m, i}))
    .filter(({m, i}) => m.endsWith('-01') && i >= bounds.lo && i <= bounds.hi)
    .map(({m, i}) => ({value: i, label: isCompact ? `'${m.slice(2, 4)}` : m.slice(0, 4)}));
  const focus = town ? data.towns.find(t => t.town === town)?.latLng ?? null : null;
  // Short price labels where there is room; names join them once zoomed in.
  const hasLabels = (!isCompact && zoom >= 11.5) || zoom >= 13;
  const hasNames = zoom >= 13;

  type Row = (typeof rows)[number] & Record<string, unknown>;
  const cols: TableColumn<Row>[] = [
    {key: 'town', header: 'Town', width: proportional(1), renderCell: r => <Link href="#/overview" onClick={e => { e.preventDefault(); setOpen(r.town); }}>{titleCase(r.town)}</Link>},
    {key: 'price', header: 'Median price', width: pixel(130), align: 'end', renderCell: r => sgd(r.price)},
    ...(isCompact ? [] : [{key: 'psm', header: 'Per m²', width: pixel(100), align: 'end' as const, renderCell: (r: Row) => sgd(r.psm)}]),
    {key: 'count', header: 'Sales', width: pixel(80), align: 'end', renderCell: r => num(r.count)},
    ...(isCompact ? [] : [{key: 'change', header: '% increase', width: pixel(110), align: 'end' as const, renderCell: (r: Row) => pct(r.change)}]),
  ];

  const panel = open ? <TownPanel town={open} monthIdx={cur} data={data} onClose={() => setOpen(null)} /> : null;

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
        <VStack gap={0}>
          <HStack gap={1} vAlign="center">
            <Heading level={2} accessibilityLevel={2}>Singapore price map</Heading>
            <HelpTerm topic="median" />
          </HStack>
          <Text color="secondary">{flatType ? titleCase(flatType) : 'All flat types'}, by town. Drag the slider under the map to see any month since 2017.</Text>
        </VStack>
        <HStack gap={2} wrap="wrap" vAlign="center">
          <SegmentedControl label="Show" value={metric} onChange={v => setMetric(v as Metric)} size={isCompact ? 'sm' : 'md'}>
            <SegmentedControlItem value="price" label="Price" />
            <SegmentedControlItem value="psm" label="Per m²" />
            <SegmentedControlItem value="change" label="% increase" />
          </SegmentedControl>
          <SegmentedControl label="View as" value={view} onChange={v => setView(v as 'map' | 'table')} size={isCompact ? 'sm' : 'md'}>
            <SegmentedControlItem value="map" label="Map" icon={<Icon icon={MapIcon} size="sm" />} />
            <SegmentedControlItem value="table" label="Table" icon={<Icon icon={TableCellsIcon} size="sm" />} />
          </SegmentedControl>
        </HStack>
      </HStack>

      <Grid columns={open && !isSheet ? 3 : 1} gap={4}>
        <GridSpan columns={open && !isSheet ? 2 : 1}>
        <VStack gap={3}>
          {view === 'map' ? (
            <VStack gap={2} role="region" aria-label={`Map of Singapore HDB towns coloured by ${metric === 'change' ? 'percentage price increase since 2017, green below 50% and orange above' : metric === 'psm' ? 'median price per square metre' : 'median resale price'}, ${monthLong(month)}`}>
              <MapContainer
                center={[1.3521, 103.8198]}
                zoom={11}
                zoomSnap={0.25}
                minZoom={10}
                maxZoom={16}
                maxBounds={[[1.1, 103.5], [1.55, 104.15]]}
                scrollWheelZoom={false}
                {...stylex.props(styles.map)}>
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <BaseMap hasNames={!isCompact || zoom >= 12} />
                <FitView latLng={focus} all={allLatLng} />
                <ZoomWatch onZoom={setZoom} />
                {rows.filter(r => r.count > 0).map(r => {
                  const isSel = r.town === open || r.town === town;
                  return (
                    <CircleMarker
                      key={r.town}
                      center={r.latLng}
                      radius={(isCompact ? 4 : 7) + (isCompact ? 7 : 15) * Math.sqrt(r.count / scale.maxCount)}
                      pathOptions={{color: isSel ? C.text : '#FFFFFF', weight: isSel ? 3 : 1.5, fillColor: colorFor(r.value), fillOpacity: 0.9}}
                      eventHandlers={{click: () => setOpen(r.town)}}>
                      <Tooltip key={hasLabels ? 'p' : 'h'} direction="top" offset={[0, -6]} permanent={hasLabels}>
                        {hasLabels && !hasNames ? fmt(metric, r.value) : `${titleCase(r.town)} ${fmt(metric, r.value)}`}
                      </Tooltip>
                    </CircleMarker>
                  );
                })}
              </MapContainer>
              <Legend metric={metric} lo={scale.lo} hi={scale.hi} />
            </VStack>
          ) : (
            <Table<Row>
              data={[...shown].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity)) as Row[]}
              columns={cols}
              idKey="town"
              density="compact"
              hasHover
            />
          )}

          <Card variant="muted" padding={4}>
            <VStack gap={3}>
              <HStack gap={3} vAlign="center" wrap="wrap">

                <Text type="large" weight="semibold" xstyle={styles.month} aria-live="polite">{monthLong(month)}</Text>
              </HStack>
              <Slider
                label="Month"
                isLabelHidden
                min={bounds.lo}
                max={bounds.hi}
                value={cur}
                onChange={(v: number) => setIdx(v)}
                formatValue={v => monthLong(data.months[v] ?? month)}
                valueDisplay="none"
                marks={marks}
              />
              <Text type="supporting" color="secondary">
                12 months to {monthName(month)}: {num(totalSales)} sales across {shown.length} towns.
                {top ? ` Highest median price: ${titleCase(top.town)} (${sgd(top.price)}).` : ''}
                {riser && riser.change != null ? ` Biggest rise since 2017: ${titleCase(riser.town)} (${pct(riser.change)}).` : ''}
              </Text>
            </VStack>
          </Card>
        </VStack>
        </GridSpan>

        {open && !isSheet && (
          <Card padding={5} xstyle={styles.sticky}>{panel}</Card>
        )}
      </Grid>

      {isSheet && (
        <BottomSheet isOpen={open != null} onOpenChange={o => !o && setOpen(null)} label={open ? `${titleCase(open)} details` : 'Town details'} padding={5}>
          {panel ?? <Text> </Text>}
        </BottomSheet>
      )}
    </VStack>
  );
}
