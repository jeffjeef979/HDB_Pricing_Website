import {useEffect, useMemo, useState} from 'react';
import {ScatterChart, Scatter, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ZAxis} from 'recharts';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {Link} from '@astryxdesign/core/Link';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowLeftIcon} from '@heroicons/react/24/outline';
import {StopIcon} from '@heroicons/react/24/solid';
import {useApp} from '../state';
import {apiUrl, useApi, sgd, sgdK, num, pct, monthName, titleCase, type BlockHit, type BlockDetail, type Sale} from '../api';
import {FilterBar} from '../components/FilterBar';
import {BookmarkIcon} from '@heroicons/react/24/outline';
import {BookmarkIcon as BookmarkSolid} from '@heroicons/react/24/solid';
import {StatTile, Loading, ErrorNote, PageHeader, SectionTitle, C, BarHover, axisTick, Panel, useIsCompact} from '../components/common';

type HitRow = BlockHit & Record<string, unknown>;
type SaleRow = Sale & {id: string} & Record<string, unknown>;
type NearRow = BlockDetail['nearby'][number] & Record<string, unknown>;

function BlockSearch() {
  const {town, openBlock} = useApp();
  const isCompact = useIsCompact();
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDq(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const url = dq || town ? apiUrl('blocks/search', {q: dq, town}) : null;
  const {data, error, isLoading} = useApi<BlockHit[]>(url);

  const columns: TableColumn<HitRow>[] = [
    {key: 'block', header: 'Block', width: proportional(2), renderCell: r => (
      <Link href={`#/explore/${r.id}`} onClick={e => { e.preventDefault(); openBlock(r.id); }}>
        Blk {r.block} {titleCase(r.street)}
      </Link>
    )},
    {key: 'town', header: 'Town', width: proportional(1), renderCell: r => titleCase(r.town)},
    {key: 'sales', header: 'Sales since 2017', width: pixel(150), align: 'end', renderCell: r => num(r.sales)},
  ];

  return (
    <VStack gap={4}>
      <TextInput
        type="search"
        label="Search for a block or street"
        placeholder="e.g. 123 Ang Mo Kio Ave 3, or Tampines St 81"
        value={q}
        onChange={v => setQ(v.slice(0, 60))}
        startIcon="search"
        hasClear
        width="100%"
        description={town ? `Searching in ${titleCase(town)}. Pick "All towns" at the top to search everywhere.` : 'Searching all towns.'}
      />
      {!url ? (
        <Text color="secondary">Type a block number or street name, or pick a town at the top to see its busiest blocks.</Text>
      ) : error ? <ErrorNote message={error} /> : isLoading && !data ? <Loading /> : (
        <Table<HitRow>
          data={(data ?? []) as HitRow[]}
          columns={isCompact ? columns.filter(c => c.key !== 'town') : columns}
          idKey="id"
          density="compact"
          hasHover
        />
      )}
    </VStack>
  );
}

function SalesTimeline({sales}: {sales: Sale[]}) {
  const types = [...new Set(sales.map(s => s.flatType))].sort();
  const palette = [C.primary, C.sky, C.peach, C.slate, C.axis];
  const points = sales.map(s => {
    const [y, m] = s.month.split('-').map(Number);
    return {...s, t: y + (m - 1) / 12};
  });
  return (
    <VStack gap={2}>
      <ResponsiveContainer width="100%" height={280}>
        <ScatterChart margin={{top: 5, right: 10, left: 0, bottom: 5}}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} tickFormatter={v => String(Math.floor(v))} tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
          <YAxis dataKey="price" type="number" tickFormatter={sgdK} tick={axisTick} axisLine={false} tickLine={false} width={64} domain={['auto', 'auto']} />
          <ZAxis range={[40, 40]} />
          <Tooltip
            content={({active, payload}) => {
              if (!active || !payload?.length) return null;
              const s = payload[0].payload as Sale;
              return (
                <Card padding={3} elevation="med">
                  <VStack gap={1}>
                    <Text type="supporting" color="secondary">{monthName(s.month)}</Text>
                    <Text weight="semibold">{sgd(s.price)}</Text>
                    <Text type="supporting">{titleCase(s.flatType)}, storey {s.storey}, {s.area} m²</Text>
                  </VStack>
                </Card>
              );
            }}
          />
          {types.map((t, i) => (
            <Scatter key={t} name={titleCase(t)} data={points.filter(p => p.flatType === t)} fill={palette[i % palette.length]} isAnimationActive={false} />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
      <HStack gap={4} wrap="wrap">
        {types.map((t, i) => (
          <HStack key={t} gap={2} vAlign="center">
            <Icon icon={StopIcon} size="xsm" style={{color: palette[i % palette.length]}} />
            <Text type="supporting" color="secondary">{titleCase(t)}</Text>
          </HStack>
        ))}
      </HStack>
    </VStack>
  );
}

function StoreyBars({storeys}: {storeys: BlockDetail['storeys']}) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, storeys.length * 34)}>
      <BarChart data={storeys} layout="vertical" margin={{top: 0, right: 30, left: 0, bottom: 0}}>
        <CartesianGrid horizontal={false} stroke={C.grid} />
        <XAxis type="number" tickFormatter={v => `$${num(v)}`} tick={axisTick} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="storey" tick={axisTick} axisLine={false} tickLine={false} width={64} />
        <Tooltip
          cursor={<BarHover />}
          content={({active, payload}) => {
            if (!active || !payload?.length) return null;
            const s = payload[0].payload as BlockDetail['storeys'][number];
            return (
              <Card padding={3} elevation="med">
                <VStack gap={1}>
                  <Text type="supporting" color="secondary">Storey {s.storey}</Text>
                  <Text weight="semibold">{sgd(s.medianPsm)}/m²</Text>
                  <Text type="supporting">{pct(s.premiumPct)} vs lowest floors · {num(s.count)} sales</Text>
                </VStack>
              </Card>
            );
          }}
        />
        <Bar dataKey="medianPsm" name="Median price per m²" radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {storeys.map((s, i) => (
            <Cell key={s.storey} fill={i === 0 ? C.axis : C.primary} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function BlockView({id}: {id: number}) {
  const {flatType, openBlock, isSaved, toggleSaved} = useApp();
  const isCompact = useIsCompact();
  const {data, error, isLoading} = useApi<BlockDetail>(apiUrl(`block/${id}`, {flatType}));
  const saleRows = useMemo(() => (data?.sales ?? []).map((s, i) => ({...s, id: String(i)})) as SaleRow[], [data]);
  if (error) return <ErrorNote message={error} />;
  if (isLoading || !data) return <Loading />;

  const saleCols: TableColumn<SaleRow>[] = [
    {key: 'month', header: 'Month', width: pixel(110), renderCell: r => monthName(r.month)},
    {key: 'flatType', header: 'Type', width: pixel(110), renderCell: r => titleCase(r.flatType)},
    {key: 'storey', header: 'Storey', width: pixel(100)},
    {key: 'area', header: 'Area (m²)', width: pixel(100), align: 'end'},
    {key: 'model', header: 'Model', width: proportional(1)},
    {key: 'remainingYears', header: 'Lease left', width: pixel(100), align: 'end', renderCell: r => `${Math.floor(r.remainingYears)} yrs`},
    {key: 'price', header: 'Price', width: pixel(120), align: 'end', renderCell: r => sgd(r.price)},
    {key: 'psm', header: 'Per m²', width: pixel(90), align: 'end', renderCell: r => num(r.psm)},
  ];
  const nearCols: TableColumn<NearRow>[] = [
    {key: 'block', header: 'Block', width: proportional(2), renderCell: r => (
      <Link href={`#/explore/${r.id}`} onClick={e => { e.preventDefault(); openBlock(r.id); }}>Blk {r.block} {titleCase(r.street)}</Link>
    )},
    {key: 'medianPrice', header: 'Median price', width: proportional(1), align: 'end', renderCell: r => sgd(r.medianPrice)},
    {key: 'medianPsm', header: 'Per m²', width: pixel(90), align: 'end', renderCell: r => num(r.medianPsm)},
    {key: 'sales', header: 'Sales (2 yrs)', width: pixel(110), align: 'end'},
  ];

  return (
    <VStack gap={6}>
      <PageHeader
        title={`Blk ${data.block} ${titleCase(data.street)}`}
        description={`${titleCase(data.town)}${data.leaseStart ? ` · Lease started ${data.leaseStart} · About ${Math.max(0, data.leaseStart + 99 - new Date().getFullYear())} years left` : ''}${flatType ? ` · Showing ${titleCase(flatType)} sales` : ''}`}
        action={
          <HStack gap={2} wrap="wrap">
            <Button
              label={isSaved(data.id) ? 'Saved' : 'Save home'}
              variant={isSaved(data.id) ? 'secondary' : 'primary'}
              icon={<Icon icon={isSaved(data.id) ? BookmarkSolid : BookmarkIcon} size="sm" />}
              aria-pressed={isSaved(data.id)}
              onClick={() => toggleSaved({id: data.id, label: `Blk ${data.block} ${titleCase(data.street)}`, town: data.town})}
            />
            <Button label="Back to search" variant="secondary" icon={<Icon icon={ArrowLeftIcon} size="sm" />} href="#/explore" />
          </HStack>
        }
      />
      {data.stats.count === 0 ? (
        <Text color="secondary">No {flatType ? titleCase(flatType) : ''} sales recorded at this block. Try "All flat types" in the filters.</Text>
      ) : (
        <>
          <Grid columns={{minWidth: 200, max: 4, repeat: 'fit'}} gap={3}>
            <StatTile label="Sales since 2017" value={num(data.stats.count)} />
            <StatTile label="Median price" value={sgd(data.stats.medianPrice)} topic="median" />
            <StatTile label="Median price per m²" value={sgd(data.stats.medianPsm)} topic="psm" />
            <StatTile label="Latest sale" value={sgd(data.sales[0]?.price)} hint={data.sales[0] ? `${monthName(data.sales[0].month)}, storey ${data.sales[0].storey}` : undefined} />
          </Grid>
          <Panel><VStack gap={3}>
            <SectionTitle title="Sales timeline" topic="registration-month" />
            <Text color="secondary">Each dot is one sale.</Text>
            <SalesTimeline sales={data.sales} />
          </VStack></Panel>
          <Panel><Grid columns={{minWidth: 360, max: 2, repeat: 'fit'}} gap={8}>
            <VStack gap={3}>
              <SectionTitle title="Storey premium" topic="storey-range" />
              <Text color="secondary">Median price per m² by floor band. Grey is the lowest band; hover for the premium over it.</Text>
              <StoreyBars storeys={data.storeys} />
            </VStack>
            <VStack gap={3}>
              <SectionTitle title="Nearby blocks" topic="nearby" />
              <Table<NearRow> data={data.nearby as NearRow[]} columns={isCompact ? nearCols.filter(c => ['block', 'medianPrice'].includes(String(c.key))) : nearCols} idKey="id" density="compact" hasHover />
            </VStack>
          </Grid></Panel>
          <Panel><VStack gap={3}>
            <SectionTitle title="All sales" />
            <Table<SaleRow> data={saleRows} columns={isCompact ? saleCols.filter(c => ['month', 'storey', 'price'].includes(String(c.key))) : saleCols} idKey="id" density="compact" />
          </VStack></Panel>
        </>
      )}
    </VStack>
  );
}

export default function ExplorePage() {
  const {blockId} = useApp();
  if (blockId != null) return <BlockView id={blockId} />;
  return (
    <VStack gap={6}>
      <PageHeader title="Explore Prices" description="Find any HDB block to see every resale there since 2017, how floor affects price, and what nearby blocks sold for." />
      <FilterBar hasRange={false} />
      <Panel>
        <BlockSearch />
      </Panel>
    </VStack>
  );
}
