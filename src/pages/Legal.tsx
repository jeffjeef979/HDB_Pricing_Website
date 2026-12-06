// Terms of Use and Privacy Policy.
//
// Written in plain English so people can see what they agree to. Still a
// starting point, not legal advice: have a Singapore lawyer review before the
// site goes public, and set VITE_CONTACT_EMAIL so people can reach you.
import {useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Card} from '@astryxdesign/core/Card';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {useAuth} from '../auth';

/**
 * Who runs the site and how to reach them. Set VITE_CONTACT_EMAIL (in .env,
 * or in the host's build settings) to show a contact address.
 */
export const OWNER = {
  name: 'HDB Price Insights',
  contact: (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() || null,
  effective: '6 December 2026',
};
const reachUs = OWNER.contact ? `email us at ${OWNER.contact}` : 'contact us through the site';

const styles = stylex.create({
  page: {
    minHeight: '100dvh',
    paddingBlock: 32,
    paddingInline: 16,
    backgroundColor: '#FBF8F5',
  },
  card: {width: '100%', maxWidth: 760},
  narrow: {width: '100%', maxWidth: 480},
  list: {margin: 0, paddingInlineStart: 20, listStyleType: 'disc', display: 'flex', flexDirection: 'column', gap: 6},
});

type Section = {title: string; body: string[]};
type LegalDoc = {intro: string; summary: string[]; sections: Section[]};

const TERMS: LegalDoc = {
  intro: `These are the rules for using ${OWNER.name}. By using the site or making an account, you agree to them.`,
  summary: [
    'The site shows past HDB resale prices from data.gov.sg, plus simple estimates worked out from them.',
    'It is for information only. It is not a valuation or financial advice, so check with HDB or a professional before you buy or sell.',
    'Please don’t scrape the site, try to break it, or use it for anything unlawful.',
    'The site is free and comes with no guarantees. We can change or stop it at any time.',
  ],
  sections: [
    {title: 'What the site is for', body: [
      'We show what HDB resale flats have sold for since January 2017, and charts, rankings and estimates based on those sales. It is meant to help you understand the market.',
      'Estimates and forecasts come from simple statistics. They can be wrong, and they can’t tell you what a particular flat will sell for. Nothing here is financial, property, legal or tax advice. For a decision, talk to HDB, a licensed valuer, a property agent or a financial adviser.',
    ]},
    {title: 'Where the data comes from', body: [
      'Resale prices come from the HDB Resale Flat Prices dataset, and town boundaries from the URA Master Plan 2014. Both are published on data.gov.sg under the Singapore Open Data Licence.',
      'We update our copy when data.gov.sg updates (currently daily). The data may have gaps, delays or mistakes. We are not part of HDB, URA or the Singapore Government, and they don’t endorse this site.',
    ]},
    {title: 'Your account', body: [
      'Use your real email and keep your password to yourself. You are responsible for what happens on your account, so tell us if you think someone else has used it.',
      'You need to be 18 or over, or have a parent or guardian’s permission, to make an account. You can delete your account at any time from your profile.',
    ]},
    {title: 'Fair use', body: [
      'Please don’t copy the site in bulk with bots or scrapers, try to get around its security, overload it, pretend to be someone else, or use it for anything unlawful. If you do, we may close your account.',
    ]},
    {title: 'No guarantees', body: [
      'The site is free and provided as it is. We do our best, but we can’t promise it will always be accurate, up to date or available.',
      'As far as the law allows, we are not responsible for losses that come from using or relying on the site. Where the law doesn’t let us exclude that, our total responsibility is limited to SGD 100.',
    ]},
    {title: 'Changes', body: [
      'We may update these terms. If a change matters, we will ask you to agree again next time you sign in.',
    ]},
    {title: 'Singapore law', body: [
      'These terms follow the laws of Singapore, and any dispute goes to the Singapore courts.',
    ]},
    {title: 'Questions', body: [`If you have a question about these terms, ${reachUs}.`]},
  ],
};

const PRIVACY: LegalDoc = {
  intro: `This page explains, in plain words, what ${OWNER.name} stores about you and why. We follow Singapore’s Personal Data Protection Act (PDPA).`,
  summary: [
    'We store your name, email, profile picture choice and a scrambled copy of your password. That’s it.',
    'Your saved homes and filter choices stay in your own browser, not on our server.',
    'We use one cookie to keep you signed in. No ads, no tracking, and we never sell your data.',
    'You can change your details or delete your account at any time from your profile.',
  ],
  sections: [
    {title: 'What we store on our server', body: [
      'Your name and email address, so you can sign in and we can greet you.',
      'The profile picture you picked from our set, if you picked one. We don’t take photo uploads.',
      'A scrambled (hashed) copy of your password. We can’t see or recover your actual password.',
      'When you made your account, when you agreed to these terms, and when you last signed in.',
      'If you sign in with Google or Facebook: the name, email and account ID they share with us. We never get your Google or Facebook password and we never post for you.',
    ]},
    {title: 'What stays on your device', body: [
      'Your saved homes and filter choices (town, flat type, date range) are kept in your own browser. Clearing your browser data removes them.',
    ]},
    {title: 'What we don’t collect', body: [
      'We don’t ask for your NRIC, address, phone number, income or the flat you own. We don’t use advertising or tracking cookies, and we don’t sell or share your data for marketing.',
    ]},
    {title: 'Cookies', body: [
      'One cookie keeps you signed in. During Google or Facebook sign-in, a second short-lived cookie protects that step. Neither is used for tracking.',
    ]},
    {title: 'Logs', body: [
      'Like most websites, our server keeps short-lived technical logs (such as IP address and the pages requested) to keep the site secure and stop bots. They are deleted after a short time.',
    ]},
    {title: 'Who else sees it', body: [
      'Only the company that hosts our server, which has to keep it safe, or someone the law requires us to share it with. Google or Facebook will know you used them to sign in.',
    ]},
    {title: 'How we protect it', body: [
      'Passwords are hashed with scrypt. The sign-in cookie can’t be read by the page’s code. The account file can only be read by our server. No system is perfect, but we take sensible steps to protect your data.',
    ]},
    {title: 'Your choices', body: [
      'Change your name or picture, or delete your account, from your profile at any time. Deleting your account removes your details from our server straight away.',
      `To ask what we hold about you, or to correct it, ${reachUs}. We will reply within 30 days.`,
    ]},
    {title: 'Changes', body: ['If we change this policy in a way that matters, we will tell you on the site first.']},
  ],
};

function Doc({title, doc}: {title: string; doc: LegalDoc}) {
  return (
    <VStack gap={6}>
      <Text type="large" weight="normal">{doc.intro}</Text>
      <Card variant="blue" padding={5}>
        <VStack gap={3}>
          <Heading level={2} accessibilityLevel={2}>The short version</Heading>
          <ul {...stylex.props(styles.list)}>
            {doc.summary.map(p => <li key={p}><Text>{p}</Text></li>)}
          </ul>
        </VStack>
      </Card>
      {doc.sections.map(s => (
        <VStack gap={2} key={s.title}>
          <Heading level={3} accessibilityLevel={2}>{s.title}</Heading>
          {s.body.map((p, i) => <Text key={i}>{p}</Text>)}
        </VStack>
      ))}
      <Text type="supporting" color="secondary">{title} · Effective {OWNER.effective}</Text>
    </VStack>
  );
}

export default function LegalPage({page}: {page: 'terms' | 'privacy'}) {
  const {user} = useAuth();
  const isTerms = page === 'terms';
  return (
    <VStack as="main" hAlign="center" xstyle={styles.page}>
      <Card padding={8} xstyle={styles.card}>
        <VStack gap={6}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
            <Link href={user ? '#/overview' : '#/login'}>‹ Back to HDB Price Insights</Link>
            <Link href={isTerms ? '#/privacy' : '#/terms'}>{isTerms ? 'Privacy Policy' : 'Terms of Use'}</Link>
          </HStack>
          <Heading level={1} type="display-3">{isTerms ? 'Terms of Use' : 'Privacy Policy'}</Heading>
          <Doc title={isTerms ? 'Terms of Use' : 'Privacy Policy'} doc={isTerms ? TERMS : PRIVACY} />
        </VStack>
      </Card>
    </VStack>
  );
}

/** The agree-to-terms line used on sign-up and before Google / Facebook. */
export function TermsCheckbox({value, onChange, error}: {value: boolean; onChange: (v: boolean) => void; error?: string | null}) {
  return (
    <VStack gap={1}>
      <CheckboxInput
        value={value}
        onChange={onChange}
        label="I agree to the Terms of Use and Privacy Policy"
        description="Prices and estimates here are for information only, not financial advice or a valuation."
        status={error ? {type: 'error', message: error} : undefined}
      />
      <Text type="supporting" color="secondary">
        Read the <Link href="#/terms" isExternalLink type="supporting">Terms of Use</Link> and <Link href="#/privacy" isExternalLink type="supporting">Privacy Policy</Link>
      </Text>
    </VStack>
  );
}

/** Shown when a signed-in account hasn't agreed to the current terms yet. */
export function AcceptTerms() {
  const {acceptTerms, signOut} = useAuth();
  const [isChecked, setIsChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const go = async () => {
    if (!isChecked) return setError('Tick the box to continue.');
    setIsBusy(true);
    try {
      await acceptTerms();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setIsBusy(false);
    }
  };
  return (
    <VStack as="main" hAlign="center" vAlign="center" xstyle={styles.page}>
      <Card padding={8} xstyle={styles.narrow}>
        <VStack gap={4}>
          <Heading level={1} type="display-3">One more step</Heading>
          <Text color="secondary">Please read and agree to our terms before you continue.</Text>
          {error && !isChecked && <Banner status="error" title={error} />}
          <TermsCheckbox value={isChecked} onChange={v => { setIsChecked(v); setError(null); }} />
          <Button label="Agree and continue" variant="primary" size="lg" width="100%" isLoading={isBusy} onClick={go} />
          <Button label="Sign out" variant="ghost" width="100%" onClick={signOut} />
        </VStack>
      </Card>
    </VStack>
  );
}
