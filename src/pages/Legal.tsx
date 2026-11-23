// Terms of Use and Privacy Policy.
//
// DRAFT. Written as a starting point, not legal advice. Have a Singapore
// lawyer review before the site goes public. Fill in the OWNER values below.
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

/** Replace these before publishing. */
export const OWNER = {
  name: '[Your name or business name]',
  contact: '[your contact email]',
  effective: '22 November 2026',
};

const styles = stylex.create({
  page: {
    minHeight: '100dvh',
    paddingBlock: 32,
    paddingInline: 16,
    backgroundColor: '#FBF8F5',
  },
  card: {width: '100%', maxWidth: 760},
  narrow: {width: '100%', maxWidth: 480},
});

type Section = {title: string; body: string[]};

const TERMS: Section[] = [
  {title: 'About these terms', body: [
    `HDB Price Insights (“the site”) is run by ${OWNER.name} (“we”, “us”). By creating an account or using the site you agree to these Terms of Use and to our Privacy Policy. If you don’t agree, please don’t use the site.`,
  ]},
  {title: 'Information only, not advice', body: [
    'The site shows past HDB resale prices and simple estimates, forecasts and insights worked out from them. It is for general information only.',
    'Nothing on the site is financial, property, legal or tax advice, a valuation, or a recommendation to buy or sell any flat. Estimates and forecasts are produced by simple statistical rules, can be wrong, and are no guide to what a particular flat will sell for. Check with HDB, a licensed valuer, a property agent or a financial adviser before making a decision.',
  ]},
  {title: 'Where the data comes from', body: [
    'Resale prices come from the HDB Resale Flat Prices dataset on data.gov.sg, and map boundaries from the URA Master Plan 2014 on data.gov.sg, both used under the Singapore Open Data Licence. We are not part of, endorsed by or connected with HDB, URA or the Singapore Government.',
    'Data is shown as we receive it. It may be incomplete, delayed or contain errors, and we may change how it is shown.',
  ]},
  {title: 'No warranty', body: [
    'The site is provided “as is” and “as available”. To the fullest extent the law allows, we make no promise that the site or its data is accurate, complete, current, uninterrupted or free of errors or viruses.',
  ]},
  {title: 'Limit of our liability', body: [
    'To the fullest extent the law allows, we are not liable for any loss or damage of any kind, including loss of money, profit, opportunity or data, that comes from using or relying on the site or its data, even if we were told it might happen.',
    'Where liability can’t be excluded, our total liability to you is limited to SGD 100. Nothing in these terms limits liability that the law does not allow to be limited.',
  ]},
  {title: 'Your account', body: [
    'Give accurate details when you sign up and keep your password private. You are responsible for what happens under your account. Tell us straight away if you think someone else has used it.',
    'You must be at least 18, or have a parent or guardian’s permission, to create an account.',
  ]},
  {title: 'Fair use', body: [
    'Don’t misuse the site. That includes trying to break in or get around its security, overloading it, scraping or copying it in bulk with automated tools, using it for anything unlawful, or pretending to be someone else.',
    'We may suspend or close an account that breaks these terms, and we may change, pause or stop the site at any time.',
  ]},
  {title: 'Your responsibility to us', body: [
    'If you break these terms or the law while using the site and someone makes a claim against us because of it, you agree to cover our reasonable losses and costs from that claim.',
  ]},
  {title: 'Changes to these terms', body: [
    'We may update these terms. When we make a significant change we will ask you to agree again the next time you sign in. Continuing to use the site after that means you accept the new terms.',
  ]},
  {title: 'Law and disputes', body: [
    'These terms are governed by the laws of Singapore, and the courts of Singapore have exclusive jurisdiction over any dispute about them or the site.',
    'If a court finds any part of these terms can’t be enforced, the rest still applies.',
  ]},
  {title: 'Contact', body: [`Questions about these terms: ${OWNER.contact}.`]},
];

const PRIVACY: Section[] = [
  {title: 'Who we are', body: [
    `${OWNER.name} runs HDB Price Insights and is responsible for the personal data it holds, under Singapore’s Personal Data Protection Act 2012 (PDPA). Contact: ${OWNER.contact}.`,
  ]},
  {title: 'What we collect', body: [
    'Account details: your name, email address, and a scrambled (hashed) version of your password. We never store your actual password.',
    'If you sign in with Google or Facebook: the name, email address and account ID that service shares with us once you approve. We don’t get your Google or Facebook password and we don’t post anything for you.',
    'Records we keep: when you created your account, when you agreed to these terms and which version, and when you last signed in.',
    'In your browser only: your saved homes and filter choices are kept on your own device, not on our server. A sign-in cookie keeps you signed in.',
    'Our server keeps short technical logs (such as IP address and pages requested) to keep the site secure and working.',
  ]},
  {title: 'Why we use it', body: [
    'To create and run your account, greet you by name, keep you signed in, keep the site secure and stop misuse, and answer you when you contact us. We don’t sell your personal data, show you ads, or use it for marketing without asking first.',
  ]},
  {title: 'Cookies', body: [
    'We use one essential cookie to keep you signed in and, during Google or Facebook sign-in, one short-lived cookie to protect that step. We don’t use advertising or tracking cookies.',
  ]},
  {title: 'Who we share it with', body: [
    'Only with services that help run the site (such as our hosting provider), under duty to keep it safe, or where the law requires it. Google or Facebook will know you used them to sign in.',
  ]},
  {title: 'How long we keep it', body: [
    'For as long as you have an account. When you delete your account in Settings, we delete your account details straight away. Technical logs are kept for a short time only.',
  ]},
  {title: 'How we protect it', body: [
    'Passwords are hashed with scrypt and a unique salt. The sign-in cookie can’t be read by the page’s code. Account files are stored where only the server can read them. No method is perfectly secure, but we take reasonable steps to protect your data.',
  ]},
  {title: 'Your choices', body: [
    `You can see and change your name in Settings, and delete your account there at any time. To ask what personal data we hold about you, correct it, or withdraw consent, email ${OWNER.contact}. We will reply within 30 days.`,
  ]},
  {title: 'Changes', body: ['If we change this policy in a way that matters, we will tell you on the site before the change applies.']},
];

function Doc({title, sections}: {title: string; sections: Section[]}) {
  return (
    <VStack gap={6}>
      {sections.map(s => (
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
          <Doc title={isTerms ? 'Terms of Use' : 'Privacy Policy'} sections={isTerms ? TERMS : PRIVACY} />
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
