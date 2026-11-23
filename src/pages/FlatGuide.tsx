import * as stylex from '@stylexjs/stylex';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Text, Heading} from '@astryxdesign/core/Text';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Link} from '@astryxdesign/core/Link';
import {Icon} from '@astryxdesign/core/Icon';
import {PhotoIcon} from '@heroicons/react/24/outline';
import {FilterBar} from '../components/FilterBar';
import {useApp} from '../state';
import {apiUrl, useApi, sgd, num, type FlatGuideStats, type Stats} from '../api';
import {FLAT_TYPES, FLAT_MODELS, type GuideEntry} from '../content/flatGuide';
import {Loading, ErrorNote, PageHeader, SectionTitle, HelpTerm} from '../components/common';

const styles = stylex.create({
  img: {width: '100%', height: '100%', objectFit: 'cover', display: 'block'},
  placeholder: {backgroundColor: 'var(--color-background-muted, rgba(5, 54, 89, 0.05))', width: '100%', height: '100%'},
});

function findStats(map: Record<string, Stats> | undefined, key: string) {
  if (!map) return undefined;
  const k = Object.keys(map).find(x => x.toLowerCase() === key.toLowerCase());
  return k ? map[k] : undefined;
}

function GuideCard({entry, stats, isSelected}: {entry: GuideEntry; stats?: Stats; isSelected?: boolean}) {
  return (
    <Card variant={isSelected ? 'teal' : 'default'}>
      <VStack gap={3}>
        <AspectRatio ratio={16 / 9}>
          {entry.image ? (
            <img src={entry.image.src} alt={entry.image.alt} loading="lazy" {...stylex.props(styles.img)} />
          ) : (
            <VStack hAlign="center" vAlign="center" gap={1} xstyle={styles.placeholder}>
              <Icon icon={PhotoIcon} size="lg" color="secondary" />
              <Text type="supporting" color="secondary">Reference image coming soon</Text>
            </VStack>
          )}
        </AspectRatio>
        {entry.image && (
          <Text type="supporting" color="secondary">
            Image: {entry.image.creditHref ? <Link href={entry.image.creditHref} isExternalLink type="supporting">{entry.image.credit}</Link> : entry.image.credit}
          </Text>
        )}
        <HStack hAlign="between" vAlign="center">
          <Heading level={4} accessibilityLevel={3}>{entry.title}</Heading>
          {entry.topic && <HelpTerm topic={entry.topic} />}
        </HStack>
        {(entry.era || entry.typicalSize) && (
          <Text type="supporting" color="secondary">{[entry.era, entry.typicalSize].filter(Boolean).join(' · ')}</Text>
        )}
        <Text>{entry.description}</Text>
        <Text type="supporting" color="secondary">
          {stats && stats.count > 0
            ? `Last 3 years: ${num(stats.count)} sales · median ${sgd(stats.medianPrice)} · ${num(stats.medianArea)} m²`
            : 'No resales in the last 3 years'}
        </Text>
      </VStack>
    </Card>
  );
}

export default function FlatGuidePage() {
  const {flatType} = useApp();
  const {data, error, isLoading} = useApi<FlatGuideStats>(apiUrl('flat-guide'));
  // Show models that appear in the data even if we have no write-up yet.
  const extraModels: GuideEntry[] = data
    ? Object.keys(data.models)
        .filter(m => !FLAT_MODELS.some(e => e.key.toLowerCase() === m.toLowerCase()))
        .map(m => ({key: m, title: m, description: 'A flat model found in the HDB data. Description coming soon.', image: null}))
    : [];
  return (
    <VStack gap={6}>
      <PageHeader
        title="Flat guide"
        description="What each HDB flat type and flat model means, with what they have sold for recently."
        action={<HelpTerm topic="flat-model" label="Type vs model?" />}
      />
      <FilterBar hasRange={false} />
      {error && <ErrorNote message={error} />}
      {isLoading && <Loading />}
      <VStack gap={4}>
        <SectionTitle title="Flat types" topic="flat-type" />
        <Grid columns={{minWidth: 260, repeat: 'fill'}} gap={4}>
          {FLAT_TYPES.map(e => (
            <GuideCard key={e.key} entry={e} stats={findStats(data?.flatTypes, e.key)} isSelected={e.key === flatType} />
          ))}
        </Grid>
      </VStack>
      <VStack gap={4}>
        <SectionTitle title="Flat models" topic="flat-model" />
        <Grid columns={{minWidth: 260, repeat: 'fill'}} gap={4}>
          {[...FLAT_MODELS, ...extraModels].map(e => (
            <GuideCard key={e.key} entry={e} stats={findStats(data?.models, e.key)} />
          ))}
        </Grid>
      </VStack>
    </VStack>
  );
}
