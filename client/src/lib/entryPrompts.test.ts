import { describe, expect, it } from 'vitest';
import { activeEntryPrompt } from './entryPrompts';

describe('activeEntryPrompt', () => {
  it('mostra um aviso por vez, pela prioridade', () => {
    expect(activeEntryPrompt({})).toBeNull();
    expect(activeEntryPrompt({ 'patch-notes': true, 'tutorial-invite': true })).toBe('patch-notes');
    expect(activeEntryPrompt({ 'room-invite': true, 'patch-notes': true })).toBe('room-invite');
    expect(activeEntryPrompt({ 'room-invite': false, 'album-grants': true, 'patch-notes': true })).toBe('album-grants');
  });
});
