import {useEffect, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Table, pixel, proportional, useTableSortable} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {Pagination} from '@astryxdesign/core/Pagination';
import {Selector} from '@astryxdesign/core/Selector';
import {Link} from '@astryxdesign/core/Link';
import {useApp} from '../state';
import {apiUrl, useApi, sgd, num, sqm, monthName, titleCase, type TransactionsPage as TxPage, type SaleRow} from '../api';
import {CardSkeleton, ErrorNote, EmptyState, Panel, SectionTitle, useIsCompact} from '../components/common';

type SortKey = 'town' | 'flatType' | 'area' | 'lease' | 'price' | 'month';
type Row = SaleRow & Record<string, unknown>;

/** Sortable, paged sales table. Shared by the Overview card and the Transactions tab. */
/**
 * `latest`: show only the most recent N sales (sorted and paged in the
 * browser) instead of every sale matching the filters.
 */
export function TransactionsTable({pageSize: initialSize = 10, isCompactCard = false, latest}: {pageSize?: number; isCompactCard?: boolean; latest?: number}) {
  const {town, flatType, from, to} = useApp();
  const isCompact = useIsCompact(767);
  const [sort, setSort] = useState<SortKey>('month');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialSize);
  useEffect(() => setPage(1), [town, flatType, from, to, sort, dir, pageSize]);
  const url = !from ? null : latest
    ? apiUrl('transactions', {town, flatType, from, to, sort: 'month', dir: 'desc', page: 1, pageSize: latest})
    : apiUrl('transactions', {town, flatType, from, to, sort, dir, page, pageSize});
  const {data: raw, error, isLoading} = useApi<TxPage>(url);
  const data = raw && latest ? localPage(raw, {sort, dir, page, pageSize, latest}) : raw;
  const [retry, setRetry] = useState(0);
  void retry;

  // Sorting happens on the server (the table only holds one page).
  const colKey = sort === 'lease' ? 'remainingYears' : sort;
  const sortPlugin = useTableSortable<Row>({
    sort: [{sortKey: colKey, direction: dir === 'asc' ? 'ascending' : 'descending'}],
    onSortChange: next => {
      const first = next[0];
      if (!first) {
        setSort('month');
        setDir('desc');
        return;
      }
      setSort((first.sortKey === 'remainingYears' ? 'lease' : first.sortKey) as SortKey);
      setDir(first.direction === 'ascending' ? 'asc' : 'desc');
    },
  });

  const all: TableColumn<Row>[] = [
    {key: 'town', header: 'Town', sortable: true, width: pixel(150), renderCell: r => titleCase(r.town)},
    {key: 'block', header: 'Block / street', width: proportional(1), renderCell: r => (
      <Link href={`#/explore/${r.blockId}`}>Blk {r.block} {titleCase(r.street)}</Link>
    )},
    {key: 'flatType', header: 'Flat type', sortable: true, width: pixel(120), renderCell: r => titleCase(r.flatType)},
    {key: 'area', header: 'Floor area', sortable: true, width: pixel(120), align: 'end', renderCell: r => sqm(r.area)},
    {key: 'remainingYears', header: 'Lease left', sortable: true, width: pixel(120), align: 'end', renderCell: r => `${Math.floor(r.remainingYears)} yrs`},
    {key: 'price', header: 'Resale price', sortable: true, width: pixel(140), align: 'end', renderCell: r => <Text weight="semibold">{sgd(r.price)}</Text>},
    {key: 'month', header: 'Month', sortable: true, width: pixel(124), align: 'end', renderCell: r => monthName(r.month)},
  ];
  const columns = isCompact ? all.filter(c => ['block', 'price', 'month'].includes(String(c.key))) : all;

  if (error) return <ErrorNote message={error} onRetry={() => setRetry(x => x + 1)} />;
  if (!data) return <CardSkeleton lines={isLoading ? 6 : 2} />;
  if (data.total === 0) {
    return <EmptyState title="No sales match these filters" hint="Try a wider date range, another flat type, or all towns." />;
  }
  return (
    <VStack gap={3}>
      <Table<Row>
        data={data.rows.map((r, i) => ({...r, rowId: `${data.page}-${i}`})) as Row[]}
        columns={columns}
        idKey="rowId"
        density="compact"
        hasHover
        plugins={{sort: sortPlugin}}
      />
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
        <Text type="supporting" color="secondary">
          {num((data.page - 1) * data.pageSize + 1)}–{num(Math.min(data.total, data.page * data.pageSize))} of {latest ? `the latest ${num(data.total)}` : num(data.total)} sales
          {data.isCapped && !latest ? ` · showing the first ${num(data.browsable ?? 0)}. Pick a town, flat type or shorter period to see the rest.` : ''}
        </Text>
        <HStack gap={3} vAlign="center" wrap="wrap">
          {!isCompactCard && (
            <Selector
              label="Rows per page"
              isLabelHidden
              size="sm"
              width={130}
              options={[10, 25, 50].map(n => ({value: String(n), label: `${n} per page`}))}
              value={String(pageSize)}
              onChange={v => v && setPageSize(Number(v))}
            />
          )}
          <Pagination page={data.page} totalPages={data.pages} onChange={setPage} size="sm" variant={isCompact ? 'compact' : 'pages'} />
        </HStack>
      </HStack>
    </VStack>
  );
}

const SORT_FIELD: Record<SortKey, keyof Row> = {month: 'month', price: 'price', area: 'area', lease: 'remainingYears', town: 'town', flatType: 'flatType'};

/** Sort and page an already-fetched set of rows in the browser. */
function localPage(d: TxPage, {sort, dir, page, pageSize, latest}: {sort: SortKey; dir: 'asc' | 'desc'; page: number; pageSize: number; latest: number}): TxPage {
  const field = SORT_FIELD[sort] ?? 'month';
  const rows = d.rows.slice(0, latest).sort((a, b) => {
    const x = a[field as keyof typeof a];
    const y = b[field as keyof typeof b];
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return dir === 'asc' ? c : -c;
  });
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const p = Math.min(page, pages);
  return {...d, rows: rows.slice((p - 1) * pageSize, p * pageSize), total: rows.length, page: p, pages, pageSize};
}

export default function TransactionsPage() {
  return (
    <Panel>
      <VStack gap={4}>
        <SectionTitle title="Transactions" />
        <Text color="secondary">Every resale matching your filters. Select a column heading to sort, and a block to see all its sales.</Text>
        <TransactionsTable pageSize={25} />
      </VStack>
    </Panel>
  );
}
