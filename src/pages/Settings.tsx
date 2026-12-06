import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Divider} from '@astryxdesign/core/Divider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Banner} from '@astryxdesign/core/Banner';
import {Link} from '@astryxdesign/core/Link';
import {useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {UserAvatar, AVATARS, avatarSrc} from '../components/UserAvatar';
import {useAuth, PROVIDER_LABEL} from '../auth';
import {useApp} from '../state';
import {PageHeader, Panel, Note} from '../components/common';
import {FilterBar} from '../components/FilterBar';

const styles = stylex.create({
  grid: {display: 'flex', flexWrap: 'wrap', gap: 10},
  choice: {
    padding: 3,
    borderRadius: '50%',
    border: '2px solid transparent',
    backgroundColor: 'transparent',
    cursor: 'pointer',
    lineHeight: 0,
    transitionProperty: 'transform, border-color',
    transitionDuration: '150ms',
    ':hover': {transform: 'scale(1.06)'},
    ':focus-visible': {outline: '2px solid var(--focus-outline-color, #2A6496)', outlineOffset: 2},
  },
  picked: {borderColor: 'var(--color-text-accent, #2A6496)'},
  img: {width: 48, height: 48, borderRadius: '50%', display: 'block'},
  initials: {width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center'},
});

/** Pick a profile picture from our set, or go back to initials. */
function AvatarPicker() {
  const {user, updateAvatar} = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  if (!user) return null;
  const choose = async (id: string | null) => {
    if (id === user.avatar) return;
    setBusy(id ?? 'none');
    setError(null);
    try {
      await updateAvatar(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.');
    } finally {
      setBusy(null);
    }
  };
  return (
    <VStack gap={2}>
      <Text weight="semibold">Profile picture</Text>
      <div role="radiogroup" aria-label="Profile picture" {...stylex.props(styles.grid)}>
        <button
          type="button"
          role="radio"
          aria-checked={!user.avatar}
          aria-label="Your initials"
          title="Your initials"
          disabled={busy != null}
          onClick={() => choose(null)}
          {...stylex.props(styles.choice, !user.avatar && styles.picked)}
        >
          <span {...stylex.props(styles.initials)}><UserAvatar name={user.name} size={48} /></span>
        </button>
        {AVATARS.map(a => (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={user.avatar === a.id}
            aria-label={a.label}
            title={a.label}
            disabled={busy != null}
            onClick={() => choose(a.id)}
            {...stylex.props(styles.choice, user.avatar === a.id && styles.picked)}
          >
            <img src={avatarSrc(a.id)} alt="" {...stylex.props(styles.img)} />
          </button>
        ))}
      </div>
      {error && <Banner status="error" title={error} />}
    </VStack>
  );
}

function AccountPanel() {
  const {user, signOut, updateName, deleteAccount} = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [status, setStatus] = useState<{type: 'error' | 'success'; message: string} | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  if (!user) return null;
  const save = async () => {
    setIsSaving(true);
    try {
      await updateName(name);
      setStatus({type: 'success', message: 'Saved.'});
    } catch (e) {
      setStatus({type: 'error', message: e instanceof Error ? e.message : 'Couldn’t save. Try again.'});
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <VStack gap={4}>
      <HStack gap={3} vAlign="center">
        <UserAvatar name={user.name} avatar={user.avatar} size={64} />
        <VStack gap={1}>
          <Heading level={2} accessibilityLevel={2}>{user.name}</Heading>
          <Text color="secondary">Signed in as {user.email} with {PROVIDER_LABEL[user.provider]}.</Text>
        </VStack>
      </HStack>
      <AvatarPicker />
      <HStack gap={2} vAlign="end" wrap="wrap">
        <TextInput label="Your name" description="Used to greet you on the Prices overview." value={name} onChange={v => { setName(v.slice(0, 60)); setStatus(undefined); }} autoComplete="name" status={status} onEnter={save} width={320} />
        <Button label="Save name" isLoading={isSaving} isDisabled={!name.trim() || name.trim() === user.name} onClick={save} />
      </HStack>
      <HStack gap={2} wrap="wrap">
        <Button label="Sign out" variant="secondary" onClick={signOut} />
        {!isConfirming && <Button label="Delete account" variant="ghost" onClick={() => setIsConfirming(true)} />}
      </HStack>
      {isConfirming && (
        <VStack gap={3}>
          <Banner status="warning" title="Delete your account?" description="Your name, email and sign-in details are removed from our server straight away. This can’t be undone." />
          {deleteError && <Banner status="error" title={deleteError} />}
          <HStack gap={2}>
            <Button label="Delete my account" variant="destructive" onClick={() => deleteAccount().catch(e => setDeleteError(e instanceof Error ? e.message : 'Couldn’t delete. Try again.'))} />
            <Button label="Cancel" variant="ghost" onClick={() => setIsConfirming(false)} />
          </HStack>
        </VStack>
      )}
      <Text type="supporting" color="secondary">
        Read the <Link href="#/terms" type="supporting">Terms of Use</Link> and <Link href="#/privacy" type="supporting">Privacy Policy</Link>.
      </Text>
    </VStack>
  );
}

export default function SettingsPage() {
  const {meta, saved, toggleSaved} = useApp();
  return (
    <VStack gap={6}>
      <PageHeader title="Your profile" description="Your picture, name, default filters and account." />
      <Panel order={0}>
        <AccountPanel />
      </Panel>
      <Panel order={1}>
        <VStack gap={3}>
          <Heading level={2} accessibilityLevel={2}>Default filters</Heading>
          <Text color="secondary">These filters are remembered and used on every page. Reset returns to 4 Room, all towns, last 3 years.</Text>
          <FilterBar />
        </VStack>
      </Panel>
      <Panel order={2}>
        <VStack gap={3}>
          <Heading level={2} accessibilityLevel={2}>Saved homes</Heading>
          <Text color="secondary">{saved.length} saved on this device.</Text>
          <HStack gap={2}>
            <Button label="View saved homes" onClick={() => (window.location.hash = '#/saved')} />
            <Button label="Clear all" variant="ghost" isDisabled={!saved.length} onClick={() => saved.forEach(s => toggleSaved(s))} />
          </HStack>
        </VStack>
      </Panel>
      <Panel order={3}>
        <VStack gap={2}>
          <Heading level={2} accessibilityLevel={2}>Data</Heading>
          <Text color="secondary">
            {meta?.isDemo
              ? 'Showing demo data. Run npm run data:refresh on the computer running the site to download the real HDB data.'
              : meta
                ? `HDB Resale Flat Prices from data.gov.sg, ${meta.firstMonth} to ${meta.lastMonth}, ${meta.rows.toLocaleString()} sales. Checked for updates every few hours.`
                : 'Loading…'}
          </Text>
          <Divider />
          <Text type="supporting" color="secondary">Motion follows your device setting: turn on Reduce Motion to switch off animations.</Text>
        </VStack>
      </Panel>
    </VStack>
  );
}
