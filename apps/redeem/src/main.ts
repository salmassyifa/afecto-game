// Staff redemption page: PIN, then code entry or QR scan; shows username, tier and marks the voucher used
// in one transaction (RFC §6). Milestone M3. This is a placeholder layout only.

const VOUCHER_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L

export const normaliseCode = (raw: string): string =>
  raw.toUpperCase().replace(/[^A-Z0-9]/g, '');

export const looksLikeVoucher = (code: string): boolean =>
  code.length === 8 && [...code].every((c) => VOUCHER_ALPHABET.includes(c));

const app = document.getElementById('app');
if (app) {
  app.innerHTML = `
    <h1>Redeem a voucher</h1>
    <form id="f">
      <label>Staff PIN <input name="pin" type="password" inputmode="numeric" autocomplete="off" required></label>
      <label>Voucher code <input name="code" autocomplete="off" required></label>
      <button type="submit">Check code</button>
    </form>
    <p id="out" role="status"></p>`;
  document.getElementById('f')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = normaliseCode(String(new FormData(e.target as HTMLFormElement).get('code')));
    const out = document.getElementById('out')!;
    out.textContent = looksLikeVoucher(code)
      ? `${code}: format OK. Server check arrives in milestone M3.`
      : 'That doesn’t look like a voucher code.';
  });
}
