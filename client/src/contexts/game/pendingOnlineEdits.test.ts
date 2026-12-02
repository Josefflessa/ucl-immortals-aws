import { describe, expect, it } from 'vitest';
import { PendingOnlineEdits } from './pendingOnlineEdits';

describe('pending lineup swaps', () => {
  it('holds intermediate room updates until all rapid swaps have replies', () => {
    const swaps = new PendingOnlineEdits();
    swaps.start('first', 'swap_player_team');
    swaps.start('second', 'set_evolve_point');
    expect(swaps.pending).toBe(true);
    expect(swaps.finish('first')).toBe(true);
    expect(swaps.pending).toBe(true);
    expect(swaps.has('team')).toBe(true);
    expect(swaps.finish('unrelated')).toBe(false);
    expect(swaps.finish('second')).toBe(true);
    expect(swaps.pending).toBe(false);
  });

  it('releases abandoned swaps and clears them when leaving a room', () => {
    const swaps = new PendingOnlineEdits();
    swaps.start('dropped', 'swap_player_team');
    expect(swaps.finish('dropped')).toBe(true);
    expect(swaps.pending).toBe(false);
    swaps.start('old-room', 'swap_draft_players');
    swaps.clear();
    expect(swaps.pending).toBe(false);
  });

  it('tracks independent fields and never predicts random or financial operations', () => {
    const edits = new PendingOnlineEdits();
    edits.start('project', 'upgrade_club_project');
    edits.start('draft', 'swap_draft_players');
    edits.start('pack', 'shop_open_pack');
    expect(edits.has('team')).toBe(true);
    expect(edits.has('points')).toBe(true);
    expect(edits.has('draft')).toBe(true);
    edits.finish('project');
    expect(edits.has('team')).toBe(false);
    expect(edits.has('points')).toBe(false);
    expect(edits.has('draft')).toBe(true);
    expect(edits.finish('pack')).toBe(false);
  });
});
