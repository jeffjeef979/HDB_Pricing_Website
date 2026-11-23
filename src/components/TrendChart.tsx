import {useMemo} from 'react';
import {ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer} from 'recharts';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Card} from '@astryxdesign/core/Card';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {StopIcon} from '@heroicons/react/24/solid';
import {monthName, sgd, sgdK, num} from '../api';
import {C, axisTick} from './common';

export type TrendRow = {month: string; value: number | null; count?: number; low?: number | null; high?: number | null; isForecast?: boolean};

function Legend({items}: {items: {color: string; label: string}[]}) {
  return (
    <HStack gap={5} wrap="wrap">
      {items.map(i => (
        <HStack key={i.label} gap={2} vAlign="center">
          <Icon icon={StopIcon} size="xsm" style={{color: i.color}} />
          <Text type="supporting" color="secondary">{i.label}</Text>
        </HStack>
      ))}
    </HStack>
  );
}

/**
 * Monthly line chart. `metric` picks the tooltip/axis format.
 * Rows flagged isForecast are drawn dashed with a shaded band.
 */
export function TrendChart({rows, metric, height = 300, label}: {rows: TrendRow[]; metric: 'price' | 'psm' | 'count'; height?: number; label: string}) {
  const data = useMemo(() => {
    const lastActual = [...rows].reverse().find(r => !r.isForecast);
    return rows.map(r => ({
      ...r,
      actual: r.isForecast ? null : r.value,
      // forecast line starts at the last actual point so the lines join
      forecast: r.isForecast ? r.value : r === lastActual && rows.some(x => x.isForecast) ? r.value : null,
      band: r.isForecast && r.low != null && r.high != null ? [r.low, r.high] : null,
    }));
  }, [rows]);
  const fmt = metric === 'count' ? num : metric === 'psm' ? (v: number) => `$${num(Math.round(v))}` : sgdK;
  const hasForecast = rows.some(r => r.isForecast);

  return (
    <VStack gap={3}>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{top: 5, right: 10, left: 0, bottom: 5}} accessibilityLayer>
          <CartesianGrid horizontal vertical={false} stroke={C.grid} />
          <XAxis
            dataKey="month"
            tickFormatter={(v: string) => monthName(v)}
            interval="preserveStartEnd"
            minTickGap={48}
            tick={axisTick}
            axisLine={false}
            tickLine={false}
          />
          <YAxis tickFormatter={fmt} tick={axisTick} axisLine={false} tickLine={false} width={64} domain={['auto', 'auto']} />
          <Tooltip
            cursor={{stroke: C.grid}}
            content={({active, payload, label: l}) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as (typeof data)[number];
              return (
                <Card padding={3} elevation="med">
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary">{monthName(String(l))}{p.isForecast ? ' (estimate)' : ''}</Text>
                    <Text weight="semibold">{p.value == null ? 'No sales' : metric === 'price' ? sgd(p.value) : fmt(p.value)}</Text>
                    {p.isForecast && p.low != null && <Text type="supporting" color="secondary">Likely range {fmt(p.low)} to {fmt(p.high!)}</Text>}
                    {p.count != null && !p.isForecast && <Text type="supporting" color="secondary">{num(p.count)} sales</Text>}
                  </VStack>
                </Card>
              );
            }}
          />
          {hasForecast && <Area type="monotone" dataKey="band" stroke="none" fill={C.peach} fillOpacity={0.15} isAnimationActive={false} name="Likely range" />}
          <defs>
            <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2A6496" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#2A6496" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="actual" stroke="none" fill="url(#trendFill)" connectNulls isAnimationActive={false} legendType="none" tooltipType="none" baseValue="dataMin" />
          <Line type="monotone" dataKey="actual" name={label} stroke={C.primary} strokeWidth={2.5} dot={false} connectNulls isAnimationActive={false} />
          {hasForecast && <Line type="monotone" dataKey="forecast" name="Estimate" stroke={C.peach} strokeWidth={2} strokeDasharray="6 4" dot={false} connectNulls isAnimationActive={false} />}
        </ComposedChart>
      </ResponsiveContainer>
      <Legend items={hasForecast ? [{color: C.primary, label}, {color: C.peach, label: 'Estimate (shaded: likely range)'}] : [{color: C.primary, label}]} />
    </VStack>
  );
}
