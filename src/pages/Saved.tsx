import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {useApp, type SavedHome} from '../state';
import {titleCase} from '../api';
import {PageHeader, Panel, EmptyState, useIsCompact} from '../components/common';

type Row = SavedHome & Record<string, unknown>;

export default function SavedPage() {
  const {saved, toggleSaved} = useApp();
  const isCompact = useIsCompact();
  const cols: TableColumn<Row>[] = [
    {key: 'label', header: 'Block', width: proportional(2), renderCell: r => <Link href={`#/explore/${r.id}`}>{r.label}</Link>},
    {key: 'town', header: 'Town', width: proportional(1), renderCell: r => titleCase(r.town)},
    {key: 'savedAt', header: 'Saved', width: pixel(120), renderCell: r => new Date(r.savedAt).toLocaleDateString('en-SG', {dateStyle: 'medium'})},
    {key: 'id', header: '', width: pixel(110), align: 'end', renderCell: r => (
      <Button label="Remove" variant="ghost" size="sm" aria-label={`Remove ${r.label}`} onClick={() => toggleSaved(r)} />
    )},
  ];
  return (
    <VStack gap={6}>
      <PageHeader title="Saved Homes" description="Blocks you starred in Block search. Open one to see every sale there." />
      <Panel>
        {saved.length === 0 ? (
          <EmptyState
            title="No saved homes yet"
            hint="Open any block in Prices, Block search and press Save home."
            action={<HStack><Button label="Explore prices" variant="primary" onClick={() => (window.location.hash = '#/explore')} /></HStack>}
          />
        ) : (
          <VStack gap={3}>
            <Text color="secondary">{saved.length} saved {saved.length === 1 ? 'home' : 'homes'}. Saved on this device for your account.</Text>
            <Table<Row> data={saved as Row[]} columns={isCompact ? cols.filter(c => c.key !== 'savedAt' && c.key !== 'town') : cols} idKey="id" density="compact" hasHover />
          </VStack>
        )}
      </Panel>
    </VStack>
  );
}
