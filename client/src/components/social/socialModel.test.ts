import { describe, expect, it } from 'vitest';
import type { FriendTradeV2 } from '@shared/game/social';
import type { FriendshipEntry } from '../../contexts/AccountContext';
import { conversationList, countdownSeconds, editItems, friendPerson, groupFriends, inviteFromSearch, inviteLink, socialCounts, tradeHeadline, tradeStage } from './socialModel';

const ME = 'me';
function entry(id: string, friendId: string, patch: Partial<FriendshipEntry> = {}): FriendshipEntry {
  return {
    id, status: 'accepted', requester_id: ME, addressee_id: friendId,
    requester_username: 'me', requester_display_name: 'Eu', requester_avatar_key: 'a', requester_avatar_background_key: 'b',
    addressee_username: friendId, addressee_display_name: friendId.toUpperCase(), addressee_avatar_key: 'a', addressee_avatar_background_key: 'b',
    created_at: 1, updated_at: 1, is_online: false, is_available: false, is_busy: false, ...patch,
  };
}

describe('groupFriends', () => {
  it('orders available, busy and offline', () => {
    const people = [
      entry('1', 'ana', { is_online: true, is_available: true }),
      entry('2', 'bia', { is_online: true, is_busy: true }),
      entry('3', 'caio', { last_seen_at: 100 }),
    ].map(item => friendPerson(item, ME));
    const sections = groupFriends(people);
    expect(sections.map(section => section.key)).toEqual(['available', 'busy', 'offline']);
    expect(sections[0].people.map(person => person.username)).toEqual(['ana']);
  });

  it('filters by name without accents or case and drops empty sections', () => {
    const people = [entry('1', 'jose', { addressee_display_name: 'José' }), entry('2', 'ana')].map(item => friendPerson(item, ME));
    expect(groupFriends(people, 'JOSE').flatMap(section => section.people).map(person => person.username)).toEqual(['jose']);
    expect(groupFriends(people, 'zzz')).toEqual([]);
  });
});

describe('conversationList and counts', () => {
  it('lists only live conversations, latest first', () => {
    const people = [
      entry('1', 'ana', { last_message: { body: 'oi', sender_id: 'ana', created_at: 10 } }),
      entry('2', 'bia', { last_message: { body: 'e aí', sender_id: ME, created_at: 20 } }),
      entry('3', 'caio'),
    ].map(item => friendPerson(item, ME));
    expect(conversationList(people).map(person => person.username)).toEqual(['bia', 'ana']);
    expect(conversationList(people)[0].lastMessage?.mine).toBe(true);
  });

  it('counts friends, online, requests, unread and trades waiting', () => {
    const counts = socialCounts([
      entry('1', 'ana', { is_online: true, unread_message_count: 2, trade_needs_attention: true }),
      entry('2', 'bia'),
      entry('3', 'x', { status: 'pending', requester_id: 'x', addressee_id: ME }),
      entry('4', 'y', { status: 'pending' }),
      entry('5', 'z', { status: 'blocked' }),
    ], ME);
    expect(counts).toMatchObject({ friends: 2, online: 1, unread: 2, requestsIn: 1, requestsOut: 1, tradesNeedingAttention: 1 });
  });
});

describe('invite links', () => {
  it('round-trips a username and rejects junk', () => {
    expect(inviteLink('https://x.com/', 'lendario10')).toBe('https://x.com/?add=lendario10');
    expect(inviteFromSearch('?add=@lendario10')).toBe('lendario10');
    expect(inviteFromSearch('?add=a')).toBeNull();
    expect(inviteFromSearch('?add=<script>')).toBeNull();
    expect(inviteFromSearch('')).toBeNull();
  });
});

describe('live trade helpers', () => {
  const base: FriendTradeV2 = {
    id: 't', friendship_id: 'f', requester_id: ME, addressee_id: 'ana', status: 'pending', revision: 1,
    requester_items: [], addressee_items: [], requester_ready: false, addressee_ready: false,
    last_edited_by: null, addressee_joined: false, ready_at: null, created_at: 1, updated_at: 1, expires_at: 2,
  };

  it('waits for the friend to join, then composes, accepts and counts down', () => {
    expect(tradeStage(base, ME)).toBe('waiting-friend');
    const joined = { ...base, addressee_joined: true, requester_items: [{ card_id: 'a', quantity: 1 }] };
    expect(tradeStage(joined, ME)).toBe('composing');
    expect(tradeStage(joined, 'ana')).toBe('composing');
    const both = { ...joined, addressee_items: [{ card_id: 'b', quantity: 1 }] };
    expect(tradeStage({ ...both, requester_ready: true }, ME)).toBe('accepted-by-me');
    expect(tradeStage({ ...both, requester_ready: true }, 'ana')).toBe('composing');
    expect(tradeStage({ ...both, requester_ready: true, addressee_ready: true, ready_at: 5 }, ME)).toBe('countdown');
    expect(tradeStage({ ...both, status: 'accepted' }, ME)).toBe('closed');
  });

  it('says who has to act', () => {
    expect(tradeHeadline(base, ME, 'Ana')).toContain('Aguardando Ana entrar');
    const joined = { ...base, addressee_joined: true };
    expect(tradeHeadline(joined, ME, 'Ana')).toContain('Escolha as cartas');
    expect(tradeHeadline({ ...joined, requester_items: [{ card_id: 'a', quantity: 1 }] }, ME, 'Ana')).toContain('Aguardando Ana escolher');
  });

  it('rounds the countdown up so it shows 5 to 1', () => {
    expect(countdownSeconds(5000)).toBe(5);
    expect(countdownSeconds(4001)).toBe(5);
    expect(countdownSeconds(1)).toBe(1);
    expect(countdownSeconds(-20)).toBe(0);
  });

  it('edits item lists without duplicates and removes at zero', () => {
    let items = editItems([], 'a', 1);
    items = editItems(items, 'a', 3);
    expect(items).toEqual([{ card_id: 'a', quantity: 3 }]);
    expect(editItems(items, 'a', 0)).toEqual([]);
  });
});
