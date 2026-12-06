import { useEffect, useState } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';
import { api, useAccount } from '../../contexts/AccountContext';
import { useGame } from '../../contexts/GameContext';
import { takeAuthModeIntent } from '../../components/account/AccountGate';
import TurnstileWidget from '../../components/account/TurnstileWidget';
import { AppShell, Button, Field, Input, PageContainer, Panel, StatusBanner } from '../../design-system';

import { AUTH_USERNAME_RE, AUTH_PASSWORD_MIN_LENGTH } from './parts';

let authConfigCache: Promise<string | null> | null = null;
function loadTurnstileSiteKey(): Promise<string | null> {
  if (!authConfigCache) {
    authConfigCache = api<{ turnstileSiteKey: string | null }>('/api/auth/config')
      .then(data => data.turnstileSiteKey ?? null)
      .catch(() => null);
  }
  return authConfigCache;
}

/** The sign-in and sign-up screen of someone without an account. It owns its form, so typing re-renders nothing else. */
export default function AuthPanel() {
  const { dispatch } = useGame();
  const { login, register } = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>(() => takeAuthModeIntent());
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authSubmitted, setAuthSubmitted] = useState(false);
  const [authForm, setAuthForm] = useState({ username: '', displayName: '', password: '', confirmPassword: '' });
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  useEffect(() => {
    if (authMode !== 'register') return;
    let active = true;
    void loadTurnstileSiteKey().then(key => { if (active) setTurnstileSiteKey(key); });
    return () => { active = false; };
  }, [authMode]);

  const authUsernameError = authSubmitted
    ? !authForm.username.trim()
      ? 'Informe seu nome de usuário.'
      : !AUTH_USERNAME_RE.test(authForm.username.trim())
        ? 'Use de 3 a 24 letras, números, ponto, hífen ou sublinhado; comece com letra ou número.'
        : ''
    : '';
  const authPasswordError = authSubmitted
    ? !authForm.password
      ? 'Informe sua senha.'
      : authMode === 'register' && authForm.password.length < AUTH_PASSWORD_MIN_LENGTH
        ? `A senha precisa ter pelo menos ${AUTH_PASSWORD_MIN_LENGTH} caracteres.`
        : ''
    : '';
  const authConfirmPasswordError = authSubmitted && authMode === 'register'
    ? !authForm.confirmPassword
      ? 'Confirme sua senha.'
      : authForm.confirmPassword !== authForm.password
        ? 'As senhas não coincidem.'
        : ''
    : '';
  const submitAuth = async () => {
    setAuthSubmitted(true);
    setError('');
    setNotice('');
    const usernameIsValid = AUTH_USERNAME_RE.test(authForm.username.trim());
    const passwordIsValid = Boolean(authForm.password) && (authMode !== 'register' || authForm.password.length >= AUTH_PASSWORD_MIN_LENGTH);
    const confirmationIsValid = authMode !== 'register' || (Boolean(authForm.confirmPassword) && authForm.confirmPassword === authForm.password);
    if (!usernameIsValid || !passwordIsValid || !confirmationIsValid) return;
    if (authMode === 'register' && turnstileSiteKey && !turnstileToken) {
      setError('Confirme a verificação de segurança antes de criar a conta.');
      return;
    }

    setBusy(true);
    try {
      if (authMode === 'login') {
        await login(authForm.username.trim(), authForm.password);
        dispatch({ type: 'SET_PHASE', phase: 'menu' });
        return;
      }
      if (authMode === 'register') {
        await register(authForm.username.trim(), authForm.password, authForm.displayName.trim(), turnstileToken ?? undefined);
        setAuthMode('login');
        setAuthSubmitted(false);
        setAuthForm(form => ({ ...form, password: '', confirmPassword: '' }));
        setTurnstileToken(null);
        setShowPassword(false);
        setShowConfirmPassword(false);
        setNotice('Conta criada. Agora entre com seu nome de usuário e senha.');
      }
    } catch (err) {
      if (authMode === 'register' && turnstileSiteKey) setTurnstileResetKey(key => key + 1);
      setError(err instanceof Error ? err.message : 'Não foi possível concluir essa ação.');
    } finally {
      setBusy(false);
    }
  };

  const isRegister = authMode === 'register';
  const switchMode = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setAuthSubmitted(false);
    setAuthForm(form => ({ ...form, password: '', confirmPassword: '' }));
    setShowPassword(false);
    setShowConfirmPassword(false);
    setError('');
    setNotice('');
  };
  const eye = (shown: boolean, toggle: () => void, label: string) => (
    <button
      type="button"
      aria-label={shown ? `Ocultar ${label}` : `Mostrar ${label}`}
      aria-pressed={shown}
      onMouseDown={event => event.preventDefault()}
      onClick={toggle}
      className="absolute right-2 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-(--ui-radius-md) text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]"
    >
      {shown ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
    </button>
  );

  return (
    <AppShell>
      <PageContainer narrow className="flex min-h-dvh items-center justify-center py-8">
        <div className="w-full max-w-[26rem]">
          <div className="mb-6 flex flex-col items-center text-center">
            <img src="/icons/logo_ucl.png" alt="" aria-hidden="true" className="size-14 object-contain" />
            <h1 className="mt-4 font-display text-[2.25rem] uppercase leading-none tracking-display text-[var(--ui-text)]">{isRegister ? 'Criar conta' : 'Entrar'}</h1>
            <p className="mt-2 text-body-sm text-[var(--ui-text-muted)]">
              {isRegister ? 'Guarde seu progresso, dispute o ranking e jogue com amigos.' : 'Use o nome de usuário e a senha da sua conta.'}
            </p>
          </div>

          <Panel className="space-y-5 p-5 sm:p-6">
            {notice ? <StatusBanner tone="success" title="Conta criada">{notice}</StatusBanner> : null}
            {error ? <StatusBanner tone="danger" title="Não foi possível continuar">{error}</StatusBanner> : null}

            <form noValidate className="space-y-4" onSubmit={event => { event.preventDefault(); void submitAuth(); }}>
              <Field label="Nome de usuário" htmlFor="account-username" error={authUsernameError} hint={isRegister ? '3 a 24 caracteres: letras, números, ponto, hífen ou sublinhado.' : undefined}>
                <Input
                  id="account-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={authForm.username}
                  maxLength={24}
                  placeholder="ex.: treinador01"
                  aria-invalid={Boolean(authUsernameError)}
                  onChange={event => { setAuthForm(form => ({ ...form, username: event.target.value })); setError(''); setNotice(''); }}
                />
              </Field>

              {isRegister ? (
                <Field label="Nome de exibição (opcional)" htmlFor="account-display-name" hint="Se deixar em branco, usamos seu nome de usuário.">
                  <Input
                    id="account-display-name"
                    name="nickname"
                    autoComplete="nickname"
                    value={authForm.displayName}
                    maxLength={40}
                    placeholder="Como você quer aparecer no jogo"
                    onChange={event => { setAuthForm(form => ({ ...form, displayName: event.target.value })); setError(''); setNotice(''); }}
                  />
                </Field>
              ) : null}

              <Field label="Senha" htmlFor="account-password" error={authPasswordError} hint={isRegister ? 'Pelo menos 8 caracteres.' : undefined}>
                <span className="relative block">
                  <Input
                    id="account-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    required
                    minLength={isRegister ? AUTH_PASSWORD_MIN_LENGTH : undefined}
                    value={authForm.password}
                    placeholder={isRegister ? 'Crie uma senha' : 'Sua senha'}
                    aria-invalid={Boolean(authPasswordError)}
                    onChange={event => { setAuthForm(form => ({ ...form, password: event.target.value })); setError(''); setNotice(''); }}
                    className="pr-12"
                  />
                  {eye(showPassword, () => setShowPassword(value => !value), 'senha')}
                </span>
              </Field>

              {isRegister ? (
                <Field label="Confirmar senha" htmlFor="account-password-confirm" error={authConfirmPasswordError}>
                  <span className="relative block">
                    <Input
                      id="account-password-confirm"
                      name="password-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={authForm.confirmPassword}
                      placeholder="Digite a senha de novo"
                      aria-invalid={Boolean(authConfirmPasswordError)}
                      onChange={event => { setAuthForm(form => ({ ...form, confirmPassword: event.target.value })); setError(''); setNotice(''); }}
                      className="pr-12"
                    />
                    {eye(showConfirmPassword, () => setShowConfirmPassword(value => !value), 'confirmação da senha')}
                  </span>
                  {!authConfirmPasswordError && authForm.confirmPassword && authForm.confirmPassword === authForm.password
                    ? <p className="flex items-center gap-1.5 text-label text-[var(--ui-success)]"><Check size={13} aria-hidden="true" /> As senhas conferem.</p>
                    : null}
                </Field>
              ) : null}

              {isRegister && turnstileSiteKey ? (
                <TurnstileWidget
                  siteKey={turnstileSiteKey}
                  resetKey={turnstileResetKey}
                  onToken={token => { setTurnstileToken(token); if (token) setError(''); }}
                />
              ) : null}

              <Button type="submit" intent="primary" size="large" block loading={busy}>{isRegister ? 'Criar conta' : 'Entrar'}</Button>
              {isRegister ? <p className="text-center text-label leading-ui-snug text-[var(--ui-text-muted)]">Não há recuperação automática de senha. Guarde seus dados de acesso.</p> : null}
            </form>
          </Panel>

          <div className="mt-5 flex flex-col items-center gap-1">
            <p className="text-body-sm text-[var(--ui-text-muted)]">
              {isRegister ? 'Já tem uma conta?' : 'Ainda não tem uma conta?'}{' '}
              <button type="button" disabled={busy} onClick={() => switchMode(isRegister ? 'login' : 'register')} className="font-bold text-[var(--ui-brand-strong)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-focus)]">
                {isRegister ? 'Entrar' : 'Criar conta'}
              </button>
            </p>
            <Button type="button" intent="ghost" disabled={busy} onClick={() => dispatch({ type: 'SET_PHASE', phase: 'menu' })}>Continuar como convidado</Button>
          </div>
        </div>
      </PageContainer>
    </AppShell>
  );
}
