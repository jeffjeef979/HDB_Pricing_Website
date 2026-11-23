import {HStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowPathIcon} from '@heroicons/react/24/outline';
import {RANGES, useApp, type RangeId} from '../state';
import {titleCase} from '../api';

/** Town, flat type and date range: they drive every card, chart and table. */
export function FilterBar({hasRange = true}: {hasRange?: boolean}) {
  const {meta, town, setTown, flatType, setFlatType, range, setRange, resetFilters} = useApp();
  const towns = [{value: 'ALL', label: 'All towns'}, ...(meta?.towns ?? []).map(t => ({value: t, label: titleCase(t)}))];
  const types = [{value: 'ALL', label: 'All flat types'}, ...(meta?.flatTypes ?? []).map(t => ({value: t, label: titleCase(t)}))];
  return (
    <HStack gap={2} vAlign="center" wrap="wrap" role="group" aria-label="Filters">
      <Selector
        label="Town"
        isLabelHidden
        size="md"
        hasSearch
        width={200}
        startIcon="location"
        options={towns}
        value={town || 'ALL'}
        onChange={v => setTown(!v || v === 'ALL' ? '' : v)}
        isLoading={!meta}
      />
      <Selector
        label="Flat type"
        isLabelHidden
        size="md"
        width={170}
        options={types}
        value={flatType || 'ALL'}
        onChange={v => setFlatType(!v || v === 'ALL' ? '' : v)}
        isLoading={!meta}
      />
      {hasRange && (
        <SegmentedControl label="Date range" value={range} onChange={v => setRange(v as RangeId)} size="md">
          {RANGES.map(r => (
            <SegmentedControlItem key={r.id} value={r.id} label={r.short} />
          ))}
        </SegmentedControl>
      )}
      <Button label="Reset" variant="ghost" icon={<Icon icon={ArrowPathIcon} size="sm" />} onClick={resetFilters} />
    </HStack>
  );
}

