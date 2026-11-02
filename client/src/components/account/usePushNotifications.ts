// UCL Immortals — web push on this device: the state of the browser's subscription and the calls to turn it on or off.
// Mounting it also binds the device's existing subscription to the account that is signed in.

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../contexts/AccountContext';

export type PushStatus = 'idle' | 'loading' | 'unsupported' | 'unconfigured' | 'blocked' | 'enabled' | 'disabled' | 'error';

function decodeApplicationServerKey(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = window.atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

export function usePushNotifications(accountId: string | null) {
  const [status, setStatus] = useState<PushStatus>('idle');
  const [config, setConfig] = useState<{ enabled: boolean; publicKey: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const subscription = useRef<PushSubscription | null>(null);

  const refresh = useCallback(async () => {
    setError('');
    if (typeof window === 'undefined'
      || !window.isSecureContext
      || !('serviceWorker' in navigator)
      || !('PushManager' in window)
      || !('Notification' in window)) {
      setStatus('unsupported');
      return;
    }
    setStatus('loading');
    try {
      const next = await api<{ enabled: boolean; publicKey: string | null }>('/api/account/push/subscription');
      setConfig(next);
      const registration = await navigator.serviceWorker.ready;
      const current = await registration.pushManager.getSubscription();
      subscription.current = current;
      if (!next.enabled || !next.publicKey) setStatus('unconfigured');
      else if (Notification.permission === 'denied') setStatus('blocked');
      else if (current) {
        // Rebind the same browser subscription to the account currently signed
        // in; this also refreshes stale keys and the device's last-seen time.
        await api('/api/account/push/subscription', { method: 'PUT', body: JSON.stringify(current.toJSON()) });
        setStatus('enabled');
      } else setStatus('disabled');
    } catch (cause) {
      setStatus('error');
      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar as notificações neste dispositivo.');
    }
  }, []);

  const enable = useCallback(async () => {
    if (!config?.enabled || !config.publicKey || busy) return;
    setBusy(true);
    setError('');
    try {
      if (Notification.permission !== 'granted') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          setStatus(permission === 'denied' ? 'blocked' : 'disabled');
          return;
        }
      }
      const registration = await navigator.serviceWorker.ready;
      const created = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeApplicationServerKey(config.publicKey) as BufferSource,
      });
      try {
        await api('/api/account/push/subscription', { method: 'PUT', body: JSON.stringify(created.toJSON()) });
      } catch (cause) {
        await created.unsubscribe().catch(() => undefined);
        throw cause;
      }
      subscription.current = created;
      setStatus('enabled');
    } catch (cause) {
      setStatus('error');
      setError(cause instanceof Error ? cause.message : 'Não foi possível ativar as notificações push.');
    } finally {
      setBusy(false);
    }
  }, [config, busy]);

  const disable = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const current = subscription.current ?? await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (current) {
        await api('/api/account/push/subscription', { method: 'DELETE', body: JSON.stringify({ endpoint: current.endpoint }) });
        const unsubscribed = await current.unsubscribe();
        if (!unsubscribed) throw new Error('Não foi possível desativar as notificações neste dispositivo.');
      }
      subscription.current = null;
      setStatus(config?.enabled ? 'disabled' : 'unconfigured');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível desativar as notificações push.');
    } finally {
      setBusy(false);
    }
  }, [config, busy]);

  useEffect(() => {
    if (accountId) void refresh();
  }, [accountId, refresh]);

  /** A device with a stale subscription can still turn it off even when push is unavailable or blocked. */
  const canDisable = status === 'enabled' || ((status === 'unconfigured' || status === 'blocked') && !!subscription.current);
  return { status, busy: busy || status === 'loading', error, enable, disable, refresh, canDisable };
}
