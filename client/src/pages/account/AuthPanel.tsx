import { useState } from 'react';
import { Check, Lock, Eye, EyeOff, LogIn, UserPlus } from 'lucide-react';
import { useAccount } from '../../contexts/AccountContext';
import { useGame } from '../../contexts/GameContext';
import { takeAuthModeIntent } from '../../components/account/AccountGate';
import { cn } from '../../lib/utils';
import { AppShell, Button, Input, PageContainer, Panel, PanelBody, StatusBanner, TopBar } from '../../design-system';

import { AUTH_USERNAME_RE, AUTH_PASSWORD_MIN_LENGTH } from './parts';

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

    setBusy(true);
    try {
      if (authMode === 'login') {
        await login(authForm.username.trim(), authForm.password);
        dispatch({ type: 'SET_PHASE', phase: 'menu' });
        return;
      }
      if (authMode === 'register') {
        await register(authForm.username.trim(), authForm.password, authForm.displayName.trim());
        setAuthMode('login');
        setAuthSubmitted(false);
        setAuthForm(form => ({ ...form, password: '', confirmPassword: '' }));
        setShowPassword(false);
        setShowConfirmPassword(false);
        setNotice('Conta criada. Agora entre com seu nome de usuário e senha.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível concluir essa ação.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <TopBar title="UCL IMMORTALS" />
      <PageContainer narrow className="flex min-h-[calc(100dvh-64px)] items-center justify-center py-6 sm:py-8">
        <div className="mx-auto w-full max-w-lg">
          <Panel className="w-full overflow-hidden border-[var(--ui-line-strong)] shadow-[0_24px_70px_rgba(0,0,0,.3)]">
            <PanelBody className="space-y-5 p-4 sm:p-7">
              <div role="group" aria-label="Acesso à conta" className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-1">
                {(['login', 'register'] as const).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={authMode === mode}
                    disabled={busy}
                    onClick={() => {
                      setAuthMode(mode);
                      setAuthSubmitted(false);
                      setAuthForm(form => ({ ...form, password: '', confirmPassword: '' }));
                      setShowPassword(false);
                      setShowConfirmPassword(false);
                      setError('');
                      setNotice('');
                    }}
                    className={cn('inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand)]', authMode === mode ? 'bg-[var(--ui-surface-2)] text-[var(--ui-brand-strong)] shadow-sm' : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]')}
                  >
                    {mode === 'login' ? <LogIn size={15} aria-hidden="true" /> : <UserPlus size={15} aria-hidden="true" />}
                    {mode === 'login' ? 'Entrar' : 'Criar conta'}
                  </button>
                ))}
              </div>

              <div>
                <h2 className="font-display text-xl text-[var(--ui-text)]">{authMode === 'login' ? 'Bem-vindo de volta' : 'Seus dados de acesso'}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ui-text-muted)]">
                  {authMode === 'login' ? 'Use o nome de usuário e a senha cadastrados.' : 'Escolha um nome de usuário e uma senha para proteger sua conta.'}
                </p>
              </div>

              {notice ? <StatusBanner tone="success" title="Cadastro concluído">{notice}</StatusBanner> : null}
              {error ? <StatusBanner tone="danger" title="Não foi possível acessar a conta">{error}</StatusBanner> : null}

              <form noValidate className="space-y-4" onSubmit={event => { event.preventDefault(); void submitAuth(); }}>
                <label htmlFor="account-username" className="block space-y-2">
                  <span className="ui-kicker">NOME DE USUÁRIO</span>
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
                    aria-describedby={authUsernameError ? 'account-username-error' : authMode === 'register' ? 'account-username-help' : undefined}
                    onChange={event => { setAuthForm(form => ({ ...form, username: event.target.value })); setError(''); setNotice(''); }}
                  />
                  {authUsernameError ? <span id="account-username-error" className="block text-xs text-[var(--ui-danger)]" role="alert">{authUsernameError}</span>
                    : authMode === 'register' ? <span id="account-username-help" className="block text-xs text-[var(--ui-text-faint)]">3–24 caracteres: letras, números, ponto, hífen ou sublinhado.</span> : null}
                </label>

                {authMode === 'register' ? <label htmlFor="account-display-name" className="block space-y-2">
                  <span className="ui-kicker">NOME DE EXIBIÇÃO <span className="normal-case tracking-normal text-[var(--ui-text-faint)]">· opcional</span></span>
                  <Input
                    id="account-display-name"
                    name="nickname"
                    autoComplete="nickname"
                    value={authForm.displayName}
                    maxLength={40}
                    placeholder="Como você quer aparecer no jogo"
                    onChange={event => { setAuthForm(form => ({ ...form, displayName: event.target.value })); setError(''); setNotice(''); }}
                  />
                  <span className="block text-xs text-[var(--ui-text-faint)]">Se deixar em branco, usaremos seu nome de usuário. Você pode mudar depois.</span>
                </label> : null}

                <label htmlFor="account-password" className="block space-y-2">
                  <span className="ui-kicker">SENHA</span>
                  <span className="relative block">
                    <Input
                      id="account-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                      required
                      minLength={authMode === 'register' ? AUTH_PASSWORD_MIN_LENGTH : undefined}
                      value={authForm.password}
                      placeholder={authMode === 'register' ? 'Pelo menos 8 caracteres' : 'Sua senha'}
                      aria-invalid={Boolean(authPasswordError)}
                      aria-describedby={authPasswordError ? 'account-password-error' : authMode === 'register' ? 'account-password-help' : undefined}
                      onChange={event => { setAuthForm(form => ({ ...form, password: event.target.value })); setError(''); setNotice(''); }}
                      className="pr-12"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      aria-pressed={showPassword}
                      title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      onMouseDown={event => event.preventDefault()}
                      onClick={() => setShowPassword(value => !value)}
                      className="absolute right-2 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand)]"
                    >
                      {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                    </button>
                  </span>
                  {authPasswordError ? <span id="account-password-error" className="block text-xs text-[var(--ui-danger)]" role="alert">{authPasswordError}</span>
                    : authMode === 'register' ? <span id="account-password-help" className={cn('flex items-center gap-1.5 text-xs', authForm.password.length >= AUTH_PASSWORD_MIN_LENGTH ? 'text-[var(--ui-success)]' : 'text-[var(--ui-text-faint)]')}><Check size={13} aria-hidden="true" /> Use pelo menos {AUTH_PASSWORD_MIN_LENGTH} caracteres.</span> : null}
                </label>

                {authMode === 'register' ? <label htmlFor="account-password-confirm" className="block space-y-2">
                  <span className="ui-kicker">CONFIRMAR SENHA</span>
                  <span className="relative block">
                    <Input
                      id="account-password-confirm"
                      name="password-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={authForm.confirmPassword}
                      placeholder="Digite a senha novamente"
                      aria-invalid={Boolean(authConfirmPasswordError)}
                      aria-describedby={authConfirmPasswordError ? 'account-password-confirm-error' : undefined}
                      onChange={event => { setAuthForm(form => ({ ...form, confirmPassword: event.target.value })); setError(''); setNotice(''); }}
                      className="pr-12"
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? 'Ocultar confirmação da senha' : 'Mostrar confirmação da senha'}
                      aria-pressed={showConfirmPassword}
                      title={showConfirmPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      onMouseDown={event => event.preventDefault()}
                      onClick={() => setShowConfirmPassword(value => !value)}
                      className="absolute right-2 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-brand)]"
                    >
                      {showConfirmPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                    </button>
                  </span>
                  {authConfirmPasswordError ? <span id="account-password-confirm-error" className="block text-xs text-[var(--ui-danger)]" role="alert">{authConfirmPasswordError}</span>
                    : authForm.confirmPassword && authForm.confirmPassword === authForm.password ? <span className="flex items-center gap-1.5 text-xs text-[var(--ui-success)]"><Check size={13} aria-hidden="true" /> As senhas conferem.</span> : null}
                </label> : null}

                <Button type="submit" intent="primary" size="large" className="w-full" loading={busy}>
                  <span className="inline-flex items-center justify-center gap-2">{authMode === 'login' ? <LogIn size={18} aria-hidden="true" /> : <UserPlus size={18} aria-hidden="true" />}{authMode === 'login' ? 'ENTRAR NA CONTA' : 'CRIAR MINHA CONTA'}</span>
                </Button>
              </form>

              {authMode === 'register' ? <div className="flex gap-2.5 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-inset)] p-3 text-xs leading-relaxed text-[var(--ui-text-muted)]">
                <Lock size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--ui-brand-strong)]" />
                <p>As contas usam nome de usuário e senha. Não há recuperação automática de senha; guarde seus dados de acesso com segurança.</p>
              </div> : null}

              <div className="border-t border-[var(--ui-line-subtle)] pt-4">
                <Button type="button" intent="ghost" disabled={busy} className="w-full" onClick={() => dispatch({ type: 'SET_PHASE', phase: 'menu' })}>Continuar como convidado</Button>
                <p className="mt-2 text-center text-caption leading-relaxed text-[var(--ui-text-faint)]">O modo convidado continua disponível sem criar uma conta.</p>
              </div>
            </PanelBody>
          </Panel>
        </div>
      </PageContainer>
    </AppShell>
  );
}
