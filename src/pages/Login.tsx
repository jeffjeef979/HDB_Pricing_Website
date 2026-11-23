import {useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Card} from '@astryxdesign/core/Card';
import {Text, Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {InputGroup} from '@astryxdesign/core/InputGroup';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {EyeIcon, EyeSlashIcon} from '@heroicons/react/24/outline';
import {useAuth, validateEmail, validatePassword} from '../auth';
import {TermsCheckbox} from './Legal';
import {Divider} from '@astryxdesign/core/Divider';
import {useApp} from '../state';

const styles = stylex.create({
  page: {
    minHeight: '100dvh',
    paddingBlock: 32,
    paddingInline: 16,
    backgroundColor: '#FBF8F5',
    backgroundImage: 'radial-gradient(120% 60% at 50% 0%, #EAF3FB 0%, rgba(234,243,251,0) 60%)',
  },
  card: {width: '100%', maxWidth: 440},
  mascot: {width: 88, height: 88, display: 'block'},
});

type Mode = 'login' | 'signup' | 'forgot';

function PasswordField({value, onChange, error, label, isNew, onEnter}: {value: string; onChange: (v: string) => void; error?: string | null; label: string; isNew?: boolean; onEnter: () => void}) {
  const [isShown, setIsShown] = useState(false);
  return (
    <InputGroup label={label} status={error ? {type: 'error', message: error} : undefined} isRequired>
      <TextInput
        label={label}
        isLabelHidden
        type={isShown ? 'text' : 'password'}
        value={value}
        onChange={v => onChange(v.slice(0, 128))}
        autoComplete={isNew ? 'new-password' : 'current-password'}
        onEnter={onEnter}
        width="100%"
      />
      <Button
        label={isShown ? 'Hide password' : 'Show password'}
        isIconOnly
        variant="secondary"
        icon={<Icon icon={isShown ? EyeSlashIcon : EyeIcon} size="sm" />}
        onClick={() => setIsShown(s => !s)}
      />
    </InputGroup>
  );
}

const OAUTH_ERRORS: Record<string, string> = {
  terms: 'To create an account with Google or Facebook, first tick the box to agree to the Terms of Use and Privacy Policy.',
  expired: 'That sign-in took too long or was opened in another tab. Try again.',
  cancelled: 'Sign-in was cancelled.',
  'no-email': 'That account didn’t share an email address. Allow email access, or sign up with your email instead.',
  provider: 'We couldn’t finish signing you in with that account. Try again, or use your email.',
};
function oauthError() {
  const q = window.location.hash.split('?')[1] ?? '';
  const code = new URLSearchParams(q).get('error');
  return code ? (OAUTH_ERRORS[code] ?? null) : null;
}

export default function LoginPage({mode}: {mode: Mode}) {
  const {signIn, signUp, signInWith, requestReset, providers} = useAuth();
  const {next} = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const initialError = oauthError();
  const [hasAgreed, setHasAgreed] = useState(false);
  const [errors, setErrors] = useState<{name?: string | null; email?: string | null; password?: string | null; terms?: string | null}>({});
  const [formError, setFormError] = useState<string | null>(initialError);
  const [isBusy, setIsBusy] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const hasSocial = providers.google || providers.facebook;
  // Terms box: always on sign-up; on sign-in only after Google/Facebook asked for it.
  const showTerms = mode === 'signup' || (mode === 'login' && initialError === OAUTH_ERRORS.terms);

  const social = (p: 'google' | 'facebook') => {
    if (mode === 'signup' && !hasAgreed) {
      setErrors({terms: 'Tick the box to agree before you continue.'});
      return;
    }
    signInWith(p, {acceptTerms: hasAgreed, remember, next: next ?? '/overview'});
  };

  const submit = async () => {
    if (isBusy) return;
    const e = {
      name: mode === 'signup' && !name.trim() ? 'Enter your name.' : null,
      email: validateEmail(email),
      password: mode === 'forgot' ? null : validatePassword(password, mode === 'signup'),
      terms: mode === 'signup' && !hasAgreed ? 'Tick the box to agree before you create an account.' : null,
    };
    setErrors(e);
    setFormError(null);
    if (e.name || e.email || e.password || e.terms) return;
    setIsBusy(true);
    try {
      if (mode === 'login') await signIn(email, password, remember);
      else if (mode === 'signup') await signUp(name, email, password, hasAgreed);
      else {
        setResetMessage(await requestReset(email));
        return;
      }
      window.location.hash = `#${next ?? '/overview'}`;
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setIsBusy(false);
    }
  };

  const title = mode === 'login' ? 'Welcome back' : mode === 'signup' ? (next ? 'Get the full picture, free' : 'Create your account') : 'Reset your password';
  // Keep where people were heading when they switch between sign-in and sign-up.
  const nextQuery = next ? `?next=${encodeURIComponent(next)}` : '';
  const sub = mode === 'login'
    ? 'Sign in to see HDB resale prices for the towns you care about.'
    : mode === 'signup'
      ? next
        ? 'That part is for members. It’s free: create an account to see market trends, every sale, the price estimator and more.'
        : 'Save homes, remember your towns, and pick up where you left off.'
      : 'Enter the email you signed up with.';

  return (
    <VStack as="main" hAlign="center" vAlign="center" xstyle={styles.page}>
      <Card padding={8} xstyle={styles.card}>
        <VStack gap={5}>
          <Link href="#/overview" type="supporting">‹ Back to free prices</Link>
          <VStack gap={3} hAlign="center">
            <img src="/logo-192.png" alt="HDB Price Insights logo, a smiling HDB block reading a book" width={88} height={88} {...stylex.props(styles.mascot)} />
            <Text weight="semibold" color="accent">HDB Price Insights</Text>
            <Heading level={1} type="display-3">{title}</Heading>
            <Text color="secondary" justify="center">{sub}</Text>
          </VStack>

          {formError && <Banner status="error" title={formError} />}

          {mode === 'forgot' && resetMessage ? (
            <VStack gap={4}>
              <Banner status="info" title="Reset email isn’t available yet" description={resetMessage} />
              <Button label="Back to sign in" variant="primary" width="100%" size="lg" onClick={() => (window.location.hash = '#/login')} />
            </VStack>
          ) : (
            <VStack gap={4}>
              {mode !== 'forgot' && hasSocial && (
                <>
                  <VStack gap={2}>
                    {providers.google && <Button label="Continue with Google" size="lg" width="100%" onClick={() => social('google')} />}
                    {providers.facebook && <Button label="Continue with Facebook" size="lg" width="100%" onClick={() => social('facebook')} />}
                  </VStack>
                  <HStack gap={3} vAlign="center">
                    <Divider />
                    <Text type="supporting" color="secondary">or</Text>
                    <Divider />
                  </HStack>
                </>
              )}
              {mode === 'signup' && (
                <TextInput label="Your name" description="We'll greet you by this name." value={name} onChange={v => setName(v.slice(0, 60))} autoComplete="name" isRequired status={errors.name ? {type: 'error', message: errors.name} : undefined} onEnter={submit} width="100%" hasAutoFocus />
              )}
              <TextInput
                label="Email"
                type="email"
                value={email}
                onChange={v => setEmail(v.slice(0, 120))}
                autoComplete="email"
                inputMode="email"
                autoCapitalize="off"
                isRequired
                status={errors.email ? {type: 'error', message: errors.email} : undefined}
                onEnter={submit}
                width="100%"
                hasAutoFocus={mode !== 'signup'}
              />
              {mode !== 'forgot' && (
                <PasswordField label="Password" value={password} onChange={setPassword} error={errors.password} isNew={mode === 'signup'} onEnter={submit} />
              )}
              {mode === 'login' && (
                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                  <CheckboxInput label="Remember me" value={remember} onChange={setRemember} />
                  <Link href="#/forgot">Forgot password?</Link>
                </HStack>
              )}
              {showTerms && <TermsCheckbox value={hasAgreed} onChange={v => { setHasAgreed(v); setErrors(x => ({...x, terms: null})); }} error={errors.terms} />}
              <Button
                label={mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Continue'}
                variant="primary"
                size="lg"
                width="100%"
                isLoading={isBusy}
                onClick={submit}
              />
            </VStack>
          )}

          <Text justify="center" color="secondary">
            {mode === 'login' ? (
              <>New here? <Link href={`#/signup${nextQuery}`}>Create a free account</Link></>
            ) : (
              <>Already have an account? <Link href={`#/login${nextQuery}`}>Sign in</Link></>
            )}
          </Text>
          <Text type="supporting" color="secondary" justify="center">
            <Link href="#/terms" type="supporting">Terms of Use</Link> · <Link href="#/privacy" type="supporting">Privacy Policy</Link>
          </Text>
        </VStack>
      </Card>
    </VStack>
  );
}
