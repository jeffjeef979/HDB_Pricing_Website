import {useState} from 'react';
import {BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell} from 'recharts';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Card} from '@astryxdesign/core/Card';
import {Text, Heading} from '@astryxdesign/core/Text';
import {FilterBar} from '../components/FilterBar';
import {useApp} from '../state';
import {apiUrl, useApi, sgd, num, titleCase, type LeaseBands} from '../api';
import {Loading, ErrorNote, PageHeader, SectionTitle, HelpTerm, C, BarHover, ChartTip, axisTick, Panel} from '../components/common';

export default function LeasePage() {
  const {town, flatType} = useApp();
  // The picked band, by its first year. Starts on the band holding 60 years.
  const [pickedFrom, setPickedFrom] = useState<number | null>(null);
  const {data, error, isLoading} = useApi<LeaseBands>(apiUrl('lease', {town, flatType}));
  const scope = `${flatType ? titleCase(flatType) : 'flat'}${town ? ` in ${titleCase(town)}` : ''}`;

  let body = null;
  if (error) body = <ErrorNote message={error} />;
  else if (isLoading || !data) body = <Loading />;
  else if (data.bands.length < 2) body = <Text color="secondary">Not enough sales across different lease lengths to compare. Try another town or flat type.</Text>;
  else {
    const bands = data.bands;
    const years = pickedFrom ?? 60;
    const sel = bands.find(b => years >= b.from && years <= b.to) ?? (years < bands[0].from ? bands[0] : bands[bands.length - 1]);
    const selIdx = bands.indexOf(sel);
    const pick = (i: number) => setPickedFrom(bands[Math.max(0, Math.min(bands.length - 1, i))].from);
    const best = bands.reduce((a, b) => (b.from > a.from ? b : a));
    const diff = sel.medianPsm && best.medianPsm ? (sel.medianPsm / best.medianPsm - 1) * 100 : null;
    const typicalArea = sel.medianArea ?? 90;
    body = (
      <VStack gap={6}>
        <Panel>
          <VStack gap={4}>
            <Text type="supporting" color="secondary">A {scope} with {sel.label.replace('yrs', 'years')} left typically sells for</Text>
            <Heading level={1} type="display-2" accessibilityLevel={2}>{sgd(sel.medianPsm)} per m²</Heading>
            <Text type="large">
              That&rsquo;s about <Text type="large" weight="semibold">{sgd(sel.medianPsm != null ? Math.round((sel.medianPsm * typicalArea) / 1000) * 1000 : null)}</Text> for a typical {num(typicalArea)} m² flat
              {diff != null && sel !== best && (
                <>
                  , or <Text type="large" weight="semibold">{Math.abs(diff).toFixed(0)}% {diff < 0 ? 'less' : 'more'}</Text> per m² than one with {best.label.replace('yrs', 'years')} left
                </>
              )}
              .
            </Text>
            <Text type="supporting" color="secondary">Based on {num(sel.count)} sales in this band ({data.scope}). Tap another bar in the chart below to change the lease.</Text>
          </VStack>
        </Panel>
        <Panel><VStack gap={3}>
          <SectionTitle title="Price per m² by years left" topic="lease-decay" />
          <Text color="secondary">Each bar is a 5-year band of remaining lease. Tap a bar to see that band above.</Text>
          <div
            tabIndex={0}
            role="group"
            aria-label={`Lease bands chart. ${sel.label} left is picked. Use the left and right arrow keys to pick another band.`}
            onKeyDown={e => {
              if (e.key === 'ArrowLeft') { e.preventDefault(); pick(selIdx - 1); }
              if (e.key === 'ArrowRight') { e.preventDefault(); pick(selIdx + 1); }
            }}
            style={{cursor: 'pointer', outlineOffset: 4, borderRadius: 8}}
          >
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={bands} margin={{top: 5, right: 10, left: 0, bottom: 5}} onClick={st => { if (st?.activeTooltipIndex != null) pick(Number(st.activeTooltipIndex)); }}>
              <CartesianGrid vertical={false} stroke={C.grid} />
              <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={0} angle={-30} textAnchor="end" height={60} />
              <YAxis tickFormatter={v => `$${num(v)}`} tick={axisTick} axisLine={false} tickLine={false} width={64} />
              <Tooltip
                cursor={<BarHover />}
                content={({active, payload}) => {
                  if (!active || !payload?.length) return null;
                  const b = payload[0].payload as LeaseBands['bands'][number];
                  return (
                    <ChartTip label={`${b.label} left`} value={`${sgd(b.medianPsm)}/m²`} detail={`${num(b.count)} sales · median ${sgd(b.medianPrice)}`} />
                  );
                }}
              />
              <Bar dataKey="medianPsm" name="Median price per m²" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {bands.map(b => (
                  <Cell key={b.label} fill={b === sel ? C.peach : C.primary} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          </div>
          <Text type="supporting" color="secondary">
            Older flats are often bigger or closer to the city, which can hide part of the lease effect. Compare like with like.
          </Text>
        </VStack></Panel>
      </VStack>
    );
  }

  return (
    <VStack gap={6}>
      <PageHeader
        title="Lease & value"
        description="HDB flats come with a 99-year lease. See how the years left change what buyers pay."
        action={
          <HStack gap={1}>
            <HelpTerm topic="remaining-lease" label="Remaining lease?" />
            <HelpTerm topic="cpf-lease" label="CPF and lease" />
          </HStack>
        }
      />
      <FilterBar hasRange={false} />
      {body}
    </VStack>
  );
}
