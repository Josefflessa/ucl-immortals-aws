import { afterEach, describe, expect, it, vi } from 'vitest';
import { scheduleScreenWarm, showPreparedScreen } from './warmScreen';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('preparação das telas', () => {
  it('isola telas por conta e as libera ao sair da área da conta', () => {
    expect(showPreparedScreen(false, true, 'conta-a', 'conta-a')).toBe(true);
    expect(showPreparedScreen(false, true, 'conta-b', 'conta-a')).toBe(false);
    expect(showPreparedScreen(false, true, undefined, 'conta-a')).toBe(false);
    expect(showPreparedScreen(false, false, 'conta-a', 'conta-a')).toBe(false);
    expect(showPreparedScreen(true, false, undefined, null)).toBe(true);
  });
  it('aguarda a Home assentar e usa tempo ocioso', () => {
    vi.useFakeTimers();
    const warm = vi.fn();
    const idle = vi.fn();
    vi.stubGlobal('window', { setTimeout, clearTimeout, requestIdleCallback: idle, cancelIdleCallback: vi.fn() });
    vi.stubGlobal('document', { visibilityState: 'visible' });
    scheduleScreenWarm(2000, warm);
    vi.advanceTimersByTime(1999);
    expect(idle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(warm).not.toHaveBeenCalled();
    idle.mock.calls[0][0]();
    expect(warm).toHaveBeenCalledOnce();
  });

  it('cancela a preparação quando a pessoa sai da Home', () => {
    vi.useFakeTimers();
    const warm = vi.fn();
    const cancelIdle = vi.fn();
    const idle = vi.fn((_callback: () => void) => 42);
    vi.stubGlobal('window', { setTimeout, clearTimeout, requestIdleCallback: idle, cancelIdleCallback: cancelIdle });
    vi.stubGlobal('document', { visibilityState: 'visible' });
    const cancelTimer = scheduleScreenWarm(2000, warm);
    cancelTimer();
    vi.advanceTimersByTime(2000);
    expect(idle).not.toHaveBeenCalled();
    const cancelPendingIdle = scheduleScreenWarm(2000, warm);
    vi.advanceTimersByTime(2000);
    cancelPendingIdle();
    expect(cancelIdle).toHaveBeenCalledWith(42);
    idle.mock.calls[0][0]();
    expect(warm).not.toHaveBeenCalled();
  });

  it('funciona em navegadores sem callback de ociosidade', () => {
    vi.useFakeTimers();
    const warm = vi.fn();
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    vi.stubGlobal('document', { visibilityState: 'visible' });
    scheduleScreenWarm(2000, warm);
    vi.advanceTimersByTime(2000);
    expect(warm).toHaveBeenCalledOnce();
  });

  it('não prepara a tela quando o jogo está em segundo plano', () => {
    vi.useFakeTimers();
    const warm = vi.fn();
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    let listener: (() => void) | undefined;
    const documentState = { visibilityState: 'hidden', addEventListener: (_event: string, fn: () => void) => { listener = fn; }, removeEventListener: vi.fn() };
    vi.stubGlobal('document', documentState);
    scheduleScreenWarm(2000, warm);
    vi.advanceTimersByTime(2000);
    expect(warm).not.toHaveBeenCalled();
    documentState.visibilityState = 'visible';
    listener?.();
    expect(warm).toHaveBeenCalledOnce();
  });

  it('não prepara a tela depois de cancelar enquanto aguarda a janela voltar', () => {
    vi.useFakeTimers();
    const warm = vi.fn();
    let listener: (() => void) | undefined;
    const remove = vi.fn();
    const documentState = { visibilityState: 'hidden', addEventListener: (_event: string, fn: () => void) => { listener = fn; }, removeEventListener: remove };
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    vi.stubGlobal('document', documentState);
    const cancel = scheduleScreenWarm(2000, warm);
    vi.advanceTimersByTime(2000);
    cancel();
    expect(remove).toHaveBeenCalledWith('visibilitychange', listener);
    documentState.visibilityState = 'visible';
    listener?.();
    expect(warm).not.toHaveBeenCalled();
  });
});
