import {useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {AppShell} from '@astryxdesign/core/AppShell';
import {TopNav, TopNavItem} from '@astryxdesign/core/TopNav';
import {SideNav, SideNavItem, SideNavSection, SideNavCollapseButton} from '@astryxdesign/core/SideNav';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Button} from '@astryxdesign/core/Button';
import {DropdownMenu} from '@astryxdesign/core/DropdownMenu';
import {UserAvatar} from './components/UserAvatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Divider} from '@astryxdesign/core/Divider';
import {Icon} from '@astryxdesign/core/Icon';
import {
  ChartBarIcon, ScaleIcon, BookmarkIcon, ClockIcon, BookOpenIcon,
} from '@heroicons/react/24/outline';
import {
  ChartBarIcon as ChartBarSolid, ScaleIcon as ScaleSolid,
  BookmarkIcon as BookmarkSolid, ClockIcon as ClockSolid, BookOpenIcon as BookOpenSolid,
} from '@heroicons/react/24/solid';
import {AuthProvider, useAuth, PROVIDER_LABEL} from './auth';
import {Spinner} from '@astryxdesign/core/Spinner';
import {AppProvider, PRICE_TABS, isPriceRoute, PUBLIC_ROUTES, LEGAL_ROUTES, RANGES, useApp, type RangeId, type Route} from './state';
import {titleCase} from './api';
import {Note, NextStep, useIsCompact} from './components/common';
import {FilterBar} from './components/FilterBar';
import {BottomTabBar} from './components/BottomTabBar';
import LoginPage from './pages/Login';
import LegalPage, {AcceptTerms} from './pages/Legal';
import OverviewPage from './pages/Overview';
import TrendsPage from './pages/Trends';
import TransactionsPage from './pages/Transactions';
import ExplorePage from './pages/Explore';
import ComparePage from './pages/Compare';
import SavedPage from './pages/Saved';
import SettingsPage from './pages/Settings';
import LeasePage from './pages/Lease';
import FlatGuidePage from './pages/FlatGuide';

const styles = stylex.create({
  brand: {width: 44, height: 44, maxWidth: '100%', objectFit: 'contain', flexShrink: 0, display: 'block'},
  checking: {minHeight: '100dvh'},
  publicPage: {minHeight: '100dvh', paddingInline: {default: 32, '@media (max-width: 767px)': 16}, paddingBlockEnd: 24},
  publicBar: {
    position: 'sticky',
    top: 0,
    zIndex: 800,
    marginInline: {default: -32, '@media (max-width: 767px)': -16},
    paddingInline: {default: 32, '@media (max-width: 767px)': 16},
    paddingBlock: 10,
    marginBlockEnd: 24,
    backgroundColor: 'var(--hdb-glass-bar)',
    backdropFilter: 'saturate(180%) blur(20px)',
    WebkitBackdropFilter: 'saturate(180%) blur(20px)',
    boxShadow: 'var(--hdb-glass-bar-shadow)',
  },
  publicLogo: {width: 40, height: 40, display: 'block'},
  summary: {maxWidth: 820},
  page: {
    maxWidth: 1280,
    width: '100%',
    marginInline: 'auto',
    // room for the phone tab bar and the home indicator
    paddingBlockEnd: {default: 0, '@media (max-width: 767px)': 'calc(88px + env(safe-area-inset-bottom, 0px))'},
  },
});

/** Price pages that share the greeting and filters at the top. */
const isDash = (r: Route) => r === 'overview' || r === 'trends' || r === 'transactions';

function Footer() {
  const {meta} = useApp();
  const updated = meta?.isDemo
    ? 'demo data (not yet downloaded)'
    : meta
      ? new Date(meta.fetchedAt).toLocaleString('en-SG', {dateStyle: 'medium', timeStyle: 'short'})
      : '…';
  return (
    <VStack gap={2} paddingBlock={6} as="footer">
      <Divider />
      <Text type="supporting" color="secondary">
        Data source:{' '}
        <Link href="https://data.gov.sg/datasets/d_8b84c4ee58e3cfc0ece0d773c8ca6abc/view" isExternalLink type="supporting">
          HDB Resale Flat Prices, data.gov.sg
        </Link>
        . Data refreshes when data.gov.sg updates (currently daily).
      </Text>
      <Text type="supporting" color="secondary">
        Last updated: {updated}
        {meta && !meta.isDemo ? ` · Sales from ${meta.firstMonth} to ${meta.lastMonth} · ${meta.rows.toLocaleString()} transactions` : ''}
      </Text>
      <Text type="supporting" color="secondary">
        Estimates, forecasts and insights on this site come from simple models of the data shown, not valuations or financial advice. Planning area boundaries: URA Master Plan 2014, data.gov.sg, under the Singapore Open Data Licence.
      </Text>
      <Text type="supporting" color="secondary">
        <Link href="/terms" type="supporting">Terms of Use</Link> · <Link href="/privacy" type="supporting">Privacy Policy</Link>
      </Text>
    </VStack>
  );
}

const NEXT: Partial<Record<Route, {href: string; title: string; description: string}>> = {
  explore: {href: '#/lease', title: 'See how lease affects price', description: 'Tap a lease band and see what flats with that many years left sell for.'},
  lease: {href: '#/guide', title: 'Learn the flat types and models', description: 'What a 4-room, a Maisonette or a DBSS flat actually is.'},
  guide: {href: '#/compare', title: 'Compare towns side by side', description: 'Rank every town and put two or three next to each other.'},
  compare: {href: '#/trends', title: 'See where prices may head', description: 'Long-run trend, sales by year, and a 12-month estimate.'},
  trends: {href: '#/transactions', title: 'Browse every sale', description: 'Sort and page through the transactions behind the charts.'},
  transactions: {href: '#/explore', title: 'Look inside a single block', description: 'Every sale at one address, and how much higher floors add.'},
};

function PageBody({route}: {route: Route}) {
  switch (route) {
    case 'trends': return <TrendsPage />;
    case 'transactions': return <TransactionsPage />;
    case 'explore': return <ExplorePage />;
    case 'compare': return <ComparePage />;
    case 'saved': return <SavedPage />;
    case 'settings': return <SettingsPage />;
    case 'lease': return <LeasePage />;
    case 'guide': return <FlatGuidePage />;
    default: return <OverviewPage />;
  }
}

function DashHeader() {
  const {user} = useAuth();
  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Text color="secondary">Hello, {user?.name.split(' ')[0]}</Text>
        <Text as="h1" type="display-2" weight="semibold">Your HDB Market Overview</Text>
        <Text type="large" color="secondary" weight="normal">Understand prices. Compare neighbourhoods. Make informed decisions.</Text>
      </VStack>
      <FilterBar />
    </VStack>
  );
}

/** On phones: the Prices sub-tabs, as a segmented control under the top bar. */
function PriceTabs() {
  const {route} = useApp();
  return (
    <SegmentedControl label="Prices view" value={route} onChange={v => (window.location.hash = `#/${v}`)} size="sm">
      {PRICE_TABS.map(t => <SegmentedControlItem key={t.id} value={t.id} label={t.short} />)}
    </SegmentedControl>
  );
}

// Overview, Trends, Transactions and Block search all live under "Prices".
const NAV: {id: Route; label: string; icon: typeof ChartBarIcon; solid: typeof ChartBarIcon}[] = [
  {id: 'overview', label: 'Prices', icon: ChartBarIcon, solid: ChartBarSolid},
  {id: 'compare', label: 'Compare Towns', icon: ScaleIcon, solid: ScaleSolid},
  {id: 'saved', label: 'Saved Homes', icon: BookmarkIcon, solid: BookmarkSolid},
];
const LEARN: typeof NAV = [
  {id: 'lease', label: 'Lease & Value', icon: ClockIcon, solid: ClockSolid},
  {id: 'guide', label: 'Flat Guide', icon: BookOpenIcon, solid: BookOpenSolid},
];

function AccountMenu() {
  const {user, signOut} = useAuth();
  if (!user) return null;
  return (
    <DropdownMenu
      hasChevron={false}
      alignment="end"
      menuWidth={240}
      renderTrigger={props => (
        <Button {...props} label={`Account menu for ${user.name}`} isIconOnly variant="ghost" icon={<UserAvatar name={user.name} avatar={user.avatar} size="sm" />} />
      )}
      header={
        <VStack gap={1} padding={3}>
          <HStack gap={2} vAlign="center"><UserAvatar name={user.name} avatar={user.avatar} size={40} /><Text weight="semibold">{user.name}</Text></HStack>
          <Text type="supporting" color="secondary">{user.email}</Text>
          <Text type="supporting" color="secondary">Signed in with {PROVIDER_LABEL[user.provider]}</Text>
        </VStack>
      }
      items={[
        {label: 'Profile and settings', href: '#/settings'},
        {label: 'Saved homes', href: '#/saved'},
        {type: 'divider'},
        {label: 'Sign out', onClick: signOut, variant: 'destructive'},
      ]}
    />
  );
}

const NAV_KEY = 'hdb.sidebarHidden';
function useSidebar() {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(NAV_KEY) === '1';
    } catch {
      return false;
    }
  });
  const onCollapsedChange = (v: boolean) => {
    setIsCollapsed(v);
    try {
      window.localStorage.setItem(NAV_KEY, v ? '1' : '0');
    } catch {
      /* ignore */
    }
  };
  return {isCollapsed, onCollapsedChange, hasButton: false, buttonLabel: isCollapsed ? 'Show sidebar' : 'Hide sidebar'};
}

function Shell() {
  const {route, meta, metaError, blockId, saved} = useApp();
  const {user} = useAuth();
  const sidebar = useSidebar();
  const isPhone = useIsCompact(767);
  const navItem = (n: (typeof NAV)[number]) => {
    const isSel = n.id === route || (n.id === 'overview' && isPriceRoute(route));
    return (
      <SideNavItem
        key={n.id}
        label={n.label}
        href={`#/${n.id}`}
        icon={<Icon icon={n.icon} size="sm" />}
        selectedIcon={<Icon icon={n.solid} size="sm" />}
        isSelected={isSel}
        endContent={n.id === 'saved' && saved.length ? <Badge label={String(saved.length)} /> : undefined}
      />
    );
  };
  const next = NEXT[route];
  return (
    <AppShell
      height="auto"
      variant="wash"
      contentPadding={6}
      sideNav={
        <SideNav
          collapsible={sidebar}
          header={
            <HStack paddingBlock={1}>
              <Link href="#/overview" label="HDB Price Insights, go to overview">
                <img src="/logo-192.png" alt="HDB Price Insights" width={44} height={44} {...stylex.props(styles.brand)} />
              </Link>
            </HStack>
          }
        >
          <SideNavSection title="Menu" isHeaderHidden>{NAV.map(navItem)}</SideNavSection>
          <SideNavSection title="Learn">{LEARN.map(navItem)}</SideNavSection>
          {user && (
            <SideNavSection title="Profile and settings">
              <SideNavItem
                label={user.name}
                href="#/settings"
                icon={<UserAvatar name={user.name} avatar={user.avatar} size={24} />}
                isSelected={route === 'settings'}
              />
            </SideNavSection>
          )}
        </SideNav>
      }
      topNav={
        <TopNav
          label="Prices tabs"
          startContent={<>{!isPhone && <SideNavCollapseButton collapsible={sidebar} label={sidebar.buttonLabel} />}{!isPhone && isPriceRoute(route) && PRICE_TABS.map(t => <TopNavItem key={t.id} label={t.label} href={`#/${t.id}`} isSelected={route === t.id} />)}</>}
          endContent={<AccountMenu />}
        />
      }>
      <VStack gap={6} xstyle={styles.page}>
        {metaError && <Banner status="error" title="Can't reach the data server" description="Start it with npm run dev (or npm start), then reload this page." />}
        {meta?.isDemo && (
          <Note>
            <Text type="supporting" weight="semibold">Demo data.</Text> The real HDB data hasn&rsquo;t been downloaded yet, so these numbers are made up. Run npm run data:refresh, then restart the server.
          </Note>
        )}
        <VStack gap={6} key={`${route}-${blockId ?? ''}`}>
          {isPhone && isPriceRoute(route) && <PriceTabs />}
          {isDash(route) && <DashHeader />}
          <PageBody route={route} />
          {next && (route !== 'explore' || blockId != null) && <NextStep order={6} href={next.href} eyebrow="Next" title={next.title} description={next.description} />}
        </VStack>
        <Footer />
      </VStack>
      <BottomTabBar />
    </AppShell>
  );
}

/** The free page visitors see before they sign in. */
function PublicHome() {
  const isPhone = useIsCompact(767);
  return (
    <VStack xstyle={styles.publicPage}>
      <HStack as="header" hAlign="between" vAlign="center" gap={3} xstyle={styles.publicBar}>
        <Link href="#/overview" label="HDB Price Insights, home">
          <img src="/logo-192.png" alt="HDB Price Insights" width={40} height={40} {...stylex.props(styles.publicLogo)} />
        </Link>
        <HStack gap={2} vAlign="center">
          <Button label="Sign in" variant="ghost" onClick={() => (window.location.hash = '#/login')} />
          <Button label={isPhone ? 'Join free' : 'Create a free account'} variant="primary" onClick={() => (window.location.hash = '#/signup')} />
        </HStack>
      </HStack>
      <VStack as="main" gap={6} xstyle={styles.page}>
        <VStack gap={3} xstyle={styles.summary}>
          <Text as="h1" type="display-2" weight="semibold">HDB Insight Analyser</Text>
          <Text type="large" weight="normal">
            Every HDB resale sale in Singapore since January 2017, turned into clear answers. See what flats really sell for in each
            town, how prices have moved, and where they are rising fastest, so you can set a realistic budget, compare
            neighbourhoods and negotiate with confidence.
          </Text>
          <Text color="secondary">
            Built on official HDB data from data.gov.sg and updated as new sales are published. The map and headline prices below
            are free. A free account unlocks market trends, every transaction, a fair price estimator and block-by-block history.
          </Text>
        </VStack>
        <FilterBar hasRange={false} />
        <OverviewPage isPreview />
        <Footer />
      </VStack>
    </VStack>
  );
}

function Gate() {
  const {user} = useAuth();
  const {route, next} = useApp();
  const isPublic = PUBLIC_ROUTES.includes(route);
  if (LEGAL_ROUTES.includes(route)) return <LegalPage page={route as 'terms' | 'privacy'} />;
  // Checking the session with the server.
  if (user === undefined) return <VStack as="main" hAlign="center" vAlign="center" xstyle={styles.checking}><Spinner size="lg" label="Checking your sign-in" /></VStack>;
  if (user && !user.termsVersion && !isPublic) return <AcceptTerms />;
  if (!user && route === 'overview') return <PublicHome />;
  if (!user && !isPublic) {
    // Locked page: offer a free account (with a link to sign in), then come back.
    const path = window.location.hash.replace(/^#/, '').split('?')[0] || '/overview';
    const target = `#/signup?next=${encodeURIComponent(path)}`;
    if (window.location.hash !== target) window.location.replace(target);
    return null;
  }
  if (user && isPublic) {
    window.location.replace(`#${next ?? '/overview'}`);
    return null;
  }
  if (isPublic) return <LoginPage mode={route as 'login' | 'signup' | 'forgot'} />;
  return <Shell />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <Gate />
      </AppProvider>
    </AuthProvider>
  );
}
