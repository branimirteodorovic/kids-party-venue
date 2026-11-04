/** "Luka" → "Lukin", "Mia" → "Mijin", "Petar" → "Petrov". Good enough for Serbian first names. */
export function possessive(name: string): string {
  const n = name.trim();
  if (!n) return '';
  if (/ia$/i.test(n)) return n.slice(0, -1) + 'jin';
  if (/a$/i.test(n)) return n.slice(0, -1) + 'in';
  if (/ar$/i.test(n)) return n.slice(0, -2) + 'rov';
  if (/[jćčđšž]$/i.test(n)) return n + 'ev';
  return n + 'ov';
}

/** "Lukin 6. rođendan" */
export function partyTitle(childName: string, age: number): string {
  if (!childName || childName === 'Slavljenik') return `Proslava ${age}. rođendana`;
  return `${possessive(childName)} ${age}. rođendan`;
}

/** A believable bank account number for the deposit, stable per provider. */
export function bankAccount(providerId: string): string {
  let h = 0;
  for (const c of providerId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const middle = String(h).padStart(13, '0').slice(0, 13);
  return `160-${middle}-${String((h % 89) + 10)}`;
}
