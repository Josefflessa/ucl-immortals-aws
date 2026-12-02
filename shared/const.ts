// The server is authoritative for the online draft timeout. The client imports
// this same value so the visible countdown cannot drift from auto-pick.
export const DRAFT_TURN_SECONDS = 30;
export const ALBUM_PICK_MINUTES = 5;
// Tempo máximo da animação de país já ligada, incluindo o encerramento.
export const DRAFT_NATION_GRACE_MS = 6620;
// Seconds every pick stays on screen for the whole table before the next turn begins (the clock starts after).
export const DRAFT_REVEAL_SECONDS = 3;
