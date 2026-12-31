/** Real 8-bit (UTF-8) binary, so anything shown as code can be decoded by hand. */
export const toBytes = (text: string) =>
  Array.from(new TextEncoder().encode(text), (b) => b.toString(2).padStart(8, '0'));

export function fromBinary(code: string): string | null {
  const bits = code.replace(/\s+/g, '');
  if (!bits || bits.length % 8 || /[^01]/.test(bits)) return null;
  const bytes = Uint8Array.from(bits.match(/.{8}/g)!, (b) => parseInt(b, 2));
  return new TextDecoder().decode(bytes);
}

export const signals = (name: string) => [
  `WAKE UP, ${(name || 'CHOOM').toUpperCase()}`,
  'FOLLOW THE WHITE RABBIT',
  'THERE IS NO SPOON',
  'SEE YOU IN NIGHT CITY',
];
