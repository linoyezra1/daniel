export const VAT_RATE = 0.18;

export interface Money {
  net: number;
  vat: number;
  gross: number;
}

export const ZERO_MONEY: Money = { net: 0, vat: 0, gross: 0 };

export function roundMoney(n: number) {
  if (!Number.isFinite(n)) return 0;
  const sign = n < 0 ? -1 : 1;
  return (sign * Math.round(Math.abs(n) * 100 + 1e-8)) / 100;
}

/** Split a typed amount into net, VAT (18%) and gross. */
export function grossOf(amount: number, includesVat: boolean) {
  return moneyParts(amount, includesVat).gross;
}

export function moneyParts(amount: number, includesVat: boolean): Money {
  const safe = roundMoney(Number.isFinite(amount) ? amount : 0);
  if (includesVat) {
    const net = roundMoney(safe / (1 + VAT_RATE));
    const vat = roundMoney(safe - net);
    return { net, vat, gross: safe };
  }
  const vat = roundMoney(safe * VAT_RATE);
  return { net: safe, vat, gross: roundMoney(safe + vat) };
}

export function sumMoney(items: Money[]): Money {
  let net = 0;
  let vat = 0;
  let gross = 0;
  for (const item of items) {
    net += item.net;
    vat += item.vat;
    gross += item.gross;
  }
  return { net: roundMoney(net), vat: roundMoney(vat), gross: roundMoney(gross) };
}

export function scaleMoney(money: Money, factor: number): Money {
  return {
    net: roundMoney(money.net * factor),
    vat: roundMoney(money.vat * factor),
    gross: roundMoney(money.gross * factor),
  };
}

export function addMoney(a: Money, b: Money): Money {
  return {
    net: roundMoney(a.net + b.net),
    vat: roundMoney(a.vat + b.vat),
    gross: roundMoney(a.gross + b.gross),
  };
}
