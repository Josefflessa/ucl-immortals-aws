/** "Visto há X" label for an offline friend: minutes, hours, then days. */
export function lastSeenLabel(lastSeenAt: number | null | undefined, now = Date.now()): string | null {
  if (!lastSeenAt) return null;
  const minutes = Math.max(0, Math.floor((now - lastSeenAt) / 60_000));
  if (minutes < 2) return 'visto agora há pouco';
  if (minutes < 60) return `visto há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `visto há ${hours} ${hours === 1 ? 'hora' : 'horas'}`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'visto ontem';
  if (days < 30) return `visto há ${days} dias`;
  return 'visto há mais de um mês';
}
