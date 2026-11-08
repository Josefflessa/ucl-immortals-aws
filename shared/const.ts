// The server is authoritative for the online draft timeout. The client imports
// this same value so the visible countdown cannot drift from auto-pick.
export const DRAFT_TURN_SECONDS = 30;
// Seconds every pick stays on screen for the whole table before the next turn begins (the clock starts after).
export const DRAFT_REVEAL_SECONDS = 3;
