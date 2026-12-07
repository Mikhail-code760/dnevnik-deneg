// Цвета 0.1.2 из макета AI-Креатора и контраст акцента на фоне (WCAG, UI ≥ 3:1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');

function token(name) {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`));
  assert.ok(m, `нет токена --${name}`);
  return m[1].toUpperCase();
}

function lum(hex) {
  const ch = (i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(1) + 0.7152 * ch(3) + 0.0722 * ch(5);
}
const contrast = (a, b) => {
  const L1 = lum(a), L2 = lum(b);
  return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
};

test('токены 0.1.2: лавандовый акцент, мята доход, коралл расход, янтарь только предупреждение', () => {
  assert.equal(token('bg'), '#15181C');
  assert.equal(token('accent'), '#A99BFF');
  assert.equal(token('accent-ink'), '#15181C');
  assert.equal(token('income'), '#7CC6A6');
  assert.equal(token('expense'), '#E8946F');
  assert.equal(token('goal'), '#A99BFF');
  assert.equal(token('warn'), '#F2B84B');
  assert.equal(token('danger'), '#F07C7C');
  assert.match(css, /--accent-soft:\s*rgba\(169,\s*155,\s*255,\s*\.16\)/);
});

test('акцент на фоне даёт контраст ≥ 3:1 (UI)', () => {
  const ratio = contrast(token('accent'), token('bg'));
  assert.ok(ratio >= 3, `контраст акцента ${ratio.toFixed(2)}:1`);
});
