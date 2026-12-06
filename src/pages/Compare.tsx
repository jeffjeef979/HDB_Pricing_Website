import {useMemo, useState} from 'react';
import {LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend} from 'recharts';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Link} from '@astryxdesign/core/Link';
import {Typeahead, createStaticSource} from '@astryxdesign/core/Typeahead';
import {MultiSelector} from '@astryxdesign/core/MultiSelector';
import {useApp} from '../state';
import {apiUrl, useApi, sgd, num, pct, monthName, titleCase, type TownRow, type TrendPoint, type Dashboard} from '../api';
import {CardSkeleton, ErrorNote, PageHeader, SectionTitle, Panel, C, SERIES, axisTick, useIsCompact, EmptyState} from '../components/common';
import {FilterBar} from '../components/FilterBar';

type RankRow = TownRow & {rank: number} & Record<string, unknown>;

function Ranking() {
  const {town, flatType, setTown} = useApp();
  const towns = useApi<TownRow[]>(apiUrl('towns', {flatType}));
  const [found, setFound] = useState<{id: string; label: string} | null>(null);
  const isCompact = useIsCompact();
  const ranking = (towns.data ?? []).filter(r => r.medianPsm != null).map((r, i) => ({...r, rank: i + 1})) as RankRow[];
  // Same pick-from-a-list search as the town picker at the top of the page.
  const source = useMemo(
    () => createStaticSource(ranking.map(r => ({id: r.town, label: titleCase(r.town), description: `#${r.rank} of ${ranking.length}`}))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [towns.data],
  );
  const shownRanking = found
    ? ranking.filter(r => r.town === found.id)
    : [...ranking.slice(0, 5), ...ranking.filter(r => r.rank > 5 && r.town === town)];
  const maxPsm = Math.max(1, ...ranking.map(r => r.medianPsm ?? 0));
  const rankCols: TableColumn<RankRow>[] = [
    {key: 'rank', header: '#', width: pixel(isCompact ? 40 : 56)},
    {key: 'town', header: 'Town', width: isCompact ? proportional(1) : pixel(170), renderCell: r => (
      <Link href="#/compare" onClick={e => { e.preventDefault(); setTown(r.town); }}>
        {r.town === town ? <Text weight="bold" color="inherit">{titleCase(r.town)}</Text> : titleCase(r.town)}
      </Link>
    )},
    {key: 'medianPsm', header: 'Median price per m²', width: proportional(1), renderCell: r => (
      <VStack gap={1}>
        <ProgressBar value={r.medianPsm ?? 0} max={maxPsm} label={`${r.town} median per m²`} isLabelHidden />
        <Text type="supporting">{sgd(r.medianPsm)}</Text>
      </VStack>
    )},
    {key: 'yoyPsm', header: '1-yr change', width: pixel(110), align: 'end', renderCell: r => pct(r.yoyPsm)},
    {key: 'medianPrice', header: 'Median price', width: pixel(130), align: 'end', renderCell: r => sgd(r.medianPrice)},
    {key: 'count', header: 'Sales', width: pixel(80), align: 'end', renderCell: r => num(r.count)},
  ];
  return (
    <Panel><VStack gap={3}>
      <SectionTitle title="Town ranking" topic="psm" />
      <Text color="secondary">
        {found ? `Where ${found.label} ranks` : 'Top 5 towns'} by median price per m², {flatType ? titleCase(flatType) : 'all flat types'}, last 12 months. Click a town to make it your town.
      </Text>
      <Typeahead
        label="Find a town"
        isLabelHidden
        placeholder="Search all towns, e.g. Tampines"
        searchSource={source}
        value={found}
        onChange={setFound}
        hasEntriesOnFocus
        hasClear
        debounceMs={0}
        startIcon="search"
        emptySearchText="No town matches that."
      />
      {towns.error ? <ErrorNote message={towns.error} /> : !towns.data ? <CardSkeleton lines={5} /> : (
        <Table<RankRow>
          data={shownRanking}
          columns={isCompact ? rankCols.filter(c => ['rank', 'town', 'medianPsm'].includes(String(c.key))) : rankCols}
          idKey="town"
          density="compact"
          hasHover
          emptyState={<Text color="secondary">No town matches that search.</Text>}
        />
      )}
    </VStack></Panel>
  );
}

function SideBySide() {
  const {meta, town, flatType, from, to} = useApp();
  const [picked, setPicked] = useState<string[]>(() => (town ? [town] : []));
  const sel = picked.slice(0, 3);
  const d = useApi<Dashboard>(from ? apiUrl('dashboard', {flatType, from, to}) : null);
  const t0 = useApi<TrendPoint[]>(sel[0] ? apiUrl('trend', {town: sel[0], flatType}) : null);
  const t1 = useApi<TrendPoint[]>(sel[1] ? apiUrl('trend', {town: sel[1], flatType}) : null);
  const t2 = useApi<TrendPoint[]>(sel[2] ? apiUrl('trend', {town: sel[2], flatType}) : null);
  const trends = [t0.data, t1.data, t2.data];
  const fromIdx = (rows: TrendPoint[] | null) => (rows ?? []).filter(p => (!from || p.month >= from) && (!to || p.month <= to));
  const base = fromIdx(trends[0]);
  const chart = base.map((p, i) => {
    const row: Record<string, string | number | null> = {month: p.month};
    sel.forEach((t, k) => (row[t] = fromIdx(trends[k])[i]?.medianPsm ?? null));
    return row;
  });
  return (
    <Panel><VStack gap={4}>
      <SectionTitle title="Compare up to 3 towns" />
      <MultiSelector
        label="Towns to compare"
        options={(meta?.towns ?? []).map(t => ({value: t, label: titleCase(t)}))}
        value={sel}
        onChange={v => setPicked(v.slice(0, 3))}
        hasSearch
        placeholder="Pick towns, e.g. Bishan, Tampines"
        width="100%"
      />
      {sel.length === 0 ? (
        <EmptyState title="Pick two or three towns" hint="You will see their prices, sales and trends side by side." />
      ) : !d.data ? <CardSkeleton lines={3} /> : (
        <>
          <Grid columns={{minWidth: 220, repeat: 'fit'}} gap={3}>
            {sel.map((t, k) => {
              const r = d.data!.towns.find(x => x.town === t);
              return (
                <Card key={t} variant={k === 0 ? 'blue' : k === 1 ? 'orange' : 'green'} padding={4}>
                  <VStack gap={2}>
                    <Heading level={3} accessibilityLevel={3}>{titleCase(t)}</Heading>
                    <Text type="supporting" color="secondary">Median resale price</Text>
                    <Text type="large" weight="semibold">{sgd(r?.medianPrice)}</Text>
                    <Text type="supporting" color="secondary">Median price per m²</Text>
                    <Text weight="semibold">{sgd(r?.medianPsm)} · {pct(r?.changePsm)}</Text>
                    <Text type="supporting" color="secondary">{num(r?.count ?? 0)} sales, {monthName(d.data!.range.from)} to {monthName(d.data!.range.to)}</Text>
                  </VStack>
                </Card>
              );
            })}
          </Grid>
          {chart.length > 1 && (
            <VStack gap={1}>
              <Text weight="semibold">Median price per m², month by month</Text>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={chart} margin={{top: 8, right: 12, left: 0, bottom: 0}}>
                  <CartesianGrid vertical={false} stroke={C.grid} />
                  <XAxis dataKey="month" tickFormatter={(v: string) => monthName(v)} tick={axisTick} axisLine={false} tickLine={false} minTickGap={48} />
                  <YAxis tickFormatter={(v: number) => `$${num(v)}`} tick={axisTick} axisLine={false} tickLine={false} width={64} domain={['auto', 'auto']} />
                  <Tooltip
                    content={({active, payload, label}) => active && payload?.length ? (
                      <Card padding={3} elevation="med"><VStack gap={1}>
                        <Text type="supporting" color="secondary">{monthName(String(label))}</Text>
                        {payload.map(p => <Text key={String(p.dataKey)} type="supporting">{titleCase(String(p.dataKey))}: <Text type="supporting" weight="semibold">{p.value == null ? 'No sales' : sgd(Number(p.value))}</Text></Text>)}
                      </VStack></Card>
                    ) : null}
                  />
                  <Legend formatter={(v: string) => titleCase(v)} />
                  {sel.map((t, k) => (
                    <Line key={t} type="monotone" dataKey={t} name={t} stroke={SERIES[k]} strokeWidth={2.5} strokeDasharray={k === 1 ? '6 4' : k === 2 ? '2 3' : undefined} dot={false} connectNulls isAnimationActive={false} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
              <Text type="supporting" color="secondary">Lines are also drawn solid, dashed and dotted, so they can be told apart without colour.</Text>
            </VStack>
          )}
        </>
      )}
    </VStack></Panel>
  );
}

export default function ComparePage() {
  return (
    <VStack gap={6}>
      <PageHeader title="Compare Towns" description="Rank every town, then put two or three side by side." />
      <FilterBar />
      <SideBySide />
      <Ranking />
    </VStack>
  );
}
