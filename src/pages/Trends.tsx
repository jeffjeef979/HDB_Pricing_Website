import {useState} from 'react';
import {BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer} from 'recharts';
import {VStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Text} from '@astryxdesign/core/Text';
import {Selector} from '@astryxdesign/core/Selector';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {useApp} from '../state';
import {apiUrl, useApi, num, pct, titleCase, type Insights, type Forecast, type TrendPoint} from '../api';
import {TrendChart} from '../components/TrendChart';
import {CardSkeleton, ErrorNote, SectionTitle, StatTile, C, BarHover, ChartTip, axisTick, Panel, Note} from '../components/common';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function YearVolume({years}: {years: Insights['heatmap']}) {
  const options = [...years].reverse().map(y => ({value: String(y.year), label: String(y.year)}));
  const [year, setYear] = useState<string>(options[0]?.value ?? '');
  const sel = years.find(y => String(y.year) === year) ?? years[years.length - 1];
  if (!sel) return null;
  const prev = years.find(y => y.year === sel.year - 1);
  const data = sel.months.map((count, i) => ({month: MONTHS[i], count}));
  const known = data.filter(d => d.count != null) as {month: string; count: number}[];
  const total = known.reduce((a, d) => a + d.count, 0);
  // Compare only the months both years have, so a part-year is fair.
  const prevSame = prev ? sel.months.reduce<number>((a, c, i) => (c == null ? a : a + (prev.months[i] ?? 0)), 0) : 0;
  const busiest = known.reduce((a, d) => (d.count > a.count ? d : a), known[0]);
  const isPartial = known.length < 12;
  return (
    <VStack gap={4}>
      <Selector
        label="Year"
        options={options}
        value={year}
        onChange={v => v && setYear(v)}
        hasSearch
        searchPlaceholder="Type a year, e.g. 2021"
        startIcon="search"
        width={240}
      />
      <Grid columns={{minWidth: 200, max: 3, repeat: 'fit'}} gap={3}>
        <StatTile label={`Flats sold in ${sel.year}${isPartial ? ` (Jan to ${known[known.length - 1]?.month})` : ''}`} value={num(total)} />
        <StatTile label={`Compared with ${sel.year - 1}`} value={prev && prevSame ? pct((total / prevSame - 1) * 100) : '–'} hint={prev && prevSame ? `${num(prevSame)} sold in the same months` : 'No earlier data'} />
        <StatTile label="Busiest month" value={busiest ? `${busiest.month} ${sel.year}` : '–'} hint={busiest ? `${num(busiest.count)} flats sold` : undefined} />
      </Grid>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{top: 24, right: 10, left: 0, bottom: 5}}>
          <CartesianGrid vertical={false} stroke={C.grid} />
          <XAxis dataKey="month" tick={axisTick} axisLine={false} tickLine={false} interval={0} />
          <YAxis tick={axisTick} axisLine={false} tickLine={false} width={48} />
          <Tooltip
            cursor={<BarHover />}
            content={({active, payload}) => active && payload?.length && payload[0].payload.count != null ? (
              <ChartTip label={`${payload[0].payload.month} ${sel.year}`} value={`${num(payload[0].payload.count)} flats sold`} />
            ) : null}
          />
          <Bar dataKey="count" fill={C.sky} radius={[4, 4, 0, 0]} isAnimationActive={false} label={{position: 'top', fill: C.axis, fontSize: 12}} />
        </BarChart>
      </ResponsiveContainer>
    </VStack>
  );
}

function LongTrend({scope}: {scope: string}) {
  const {town, flatType} = useApp();
  const [metric, setMetric] = useState<'price' | 'psm'>('price');
  const {data, error} = useApi<TrendPoint[]>(apiUrl('trend', {town, flatType}));
  return (
    <Panel variant="blue"><VStack gap={4}>
      <SectionTitle
        title="Price trend since Jan 2017"
        topic={metric === 'psm' ? 'psm' : 'median'}
        action={
          <SegmentedControl label="Measure" value={metric} onChange={v => setMetric(v as 'price' | 'psm')} size="sm">
            <SegmentedControlItem value="price" label="Price" />
            <SegmentedControlItem value="psm" label="Per m²" />
          </SegmentedControl>
        }
      />
      <Text color="secondary">{scope}, monthly median. Median resale price is the middle sale price; median price per m² divides each price by its floor area first.</Text>
      {error ? <ErrorNote message={error} /> : !data ? <CardSkeleton chartHeight={300} /> : (
        <TrendChart
          label={metric === 'psm' ? 'Median price per m²' : 'Median resale price'}
          metric={metric}
          rows={data.map(p => ({month: p.month, value: metric === 'psm' ? p.medianPsm : p.medianPrice, count: p.count}))}
        />
      )}
    </VStack></Panel>
  );
}

export default function TrendsPage() {
  const {town, flatType} = useApp();
  const ins = useApi<Insights>(apiUrl('insights', {town, flatType}));
  const fc = useApi<Forecast>(apiUrl('forecast', {town, flatType}));
  const scope = `${flatType ? titleCase(flatType) : 'All flat types'} in ${town ? titleCase(town) : 'all towns'}`;
  return (
    <VStack gap={6}>
      <LongTrend scope={scope} />

      <Panel><VStack gap={4}>
        <SectionTitle title="Sales volume by year" />
        <Text color="secondary">Pick a year to see how many flats were sold each month ({scope}).</Text>
        {ins.error ? <ErrorNote message={ins.error} /> : !ins.data ? <CardSkeleton chartHeight={240} /> : <YearVolume years={ins.data.heatmap} />}
      </VStack></Panel>

      <Panel><VStack gap={4}>
        <SectionTitle title="Price outlook, next 12 months" topic="forecast" />
        <Note>Estimate only. This projects the recent trend forward. It can&rsquo;t see policy changes, interest rates or new supply, so treat it as a rough guide, not a prediction.</Note>
        {fc.error ? <ErrorNote message={fc.error} /> : !fc.data ? <CardSkeleton chartHeight={300} /> : !fc.data.ok ? (
          <Text color="secondary">{fc.data.message}</Text>
        ) : (
          <>
            <Text>
              If the trend of the last 3 years continued, median price per m² for {scope.toLowerCase().replace('all flat types', 'all flats')} would change by about{' '}
              <Text weight="semibold">{pct(fc.data.annualGrowthPct)}</Text> over the next year.
            </Text>
            <TrendChart
              label="Median price per m² (actual)"
              metric="psm"
              rows={[
                ...fc.data.history.map(p => ({month: p.month, value: p.medianPsm, count: p.count})),
                ...fc.data.forecast.map(p => ({month: p.month, value: p.medianPsm, low: p.low, high: p.high, isForecast: true})),
              ]}
            />
          </>
        )}
      </VStack></Panel>
    </VStack>
  );
}
