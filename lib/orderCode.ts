/** The short code printed on parcels: the first 8 characters of the order id. */
export const orderCode = (id: string) => id.slice(0, 8).toUpperCase();

/** Turns a scanned or typed code into the id range it can match. */
export function codeRange(input: string) {
  const code = input.trim().replace(/^#/, "").toLowerCase();
  if (!/^[0-9a-f]{8}$/.test(code)) return null;
  return { from: `${code}-0000-0000-0000-000000000000`, to: `${code}-ffff-ffff-ffff-ffffffffffff` };
}
