import {useEffect, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Slider} from '@astryxdesign/core/Slider';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {Divider} from '@astryxdesign/core/Divider';
import {useApp} from '../state';
import {apiUrl, useApi, sgd, num, pct, titleCase, type Estimate} from '../api';
import {Loading, ErrorNote, SectionTitle, HelpTerm, Panel, Note} from './common';

function scopeLabel(town: string, flatType: string) {
  return `${flatType ? titleCase(flatType) : 'All flat types'} in ${town ? titleCase(town) : 'all towns'}`;
}

export function Estimator() {
  const {town, flatType} = useApp();
  const [area, setArea] = useState(93);
  const [storey, setStorey] = useState(8);
  const [lease, setLease] = useState(70);
  const [debounced, setDebounced] = useState({area, storey, lease});
  useEffect(() => {
    const t = setTimeout(() => setDebounced({area, storey, lease}), 250);
    return () => clearTimeout(t);
  }, [area, storey, lease]);
  const url = flatType ? apiUrl('estimate', {town, flatType, area: debounced.area, storey: debounced.storey, remainingYears: debounced.lease}) : null;
  const {data, error, isLoading} = useApi<Estimate>(url);

  return (
    <Panel order={5}>
      <VStack gap={4}>
        <SectionTitle title="Fair price estimate" topic="estimator" />
        <Note>Predictive model only, not a valuation. This estimate comes from a simple statistical model of recent sales. It is not an HDB valuation and not financial advice.</Note>
        {!flatType ? (
          <Text color="secondary">Pick a flat type in the filters above to get an estimate.</Text>
        ) : (
          <Grid columns={{minWidth: 300, max: 2, repeat: 'fit'}} gap={6}>
            <VStack gap={4}>
              <Text color="secondary">Describe the flat ({scopeLabel(town, flatType)}):</Text>
              <NumberInput label="Floor area" units="m²" min={20} max={300} isIntegerOnly value={area} onChange={v => setArea(Math.min(300, Math.max(20, Math.round(v))))} hasNumberSteppers />
              <Slider label="Floor (storey)" min={1} max={50} value={storey} onChange={(v: number) => setStorey(v)} valueDisplay="text" />
              <Slider label="Remaining lease" min={20} max={99} value={lease} onChange={(v: number) => setLease(v)} valueDisplay="text" formatValue={v => `${v} years`} />
            </VStack>
            <VStack gap={2} vAlign="center">
              {error ? <ErrorNote message={error} /> : isLoading && !data ? <Loading /> : data && !data.ok ? (
                <Text color="secondary">{data.message}</Text>
              ) : data && data.ok ? (
                <>
                  <Text type="supporting" color="secondary">Estimated fair price</Text>
                  <Heading level={1} accessibilityLevel={3}>{sgd(data.estimate)}</Heading>
                  <Text>Likely range {sgd(data.low)} to {sgd(data.high)}</Text>
                  <Divider />
                  <Text type="supporting" color="secondary">
                    About {sgd(data.psm)}/m². Based on {num(data.comparables)} sales in the last two years ({data.scope}).
                    Each floor higher adds about {pct(data.perFloorPct)}; each extra year of lease adds about {pct(data.perLeaseYearPct)}.
                  </Text>
                  <HStack>
                    <HelpTerm topic="lease-decay" label="Why does lease matter?" />
                  </HStack>
                </>
              ) : null}
            </VStack>
          </Grid>
        )}
      </VStack>
    </Panel>
  );
}

