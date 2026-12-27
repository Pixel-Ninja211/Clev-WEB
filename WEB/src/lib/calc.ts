/** Small arithmetic parser (+ - * / % ^ and brackets). No eval. */
export function calculate(input: string): number {
  const s = input.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/');
  let i = 0;
  const eat = (c: string) => (s[i] === c ? (i++, true) : false);

  const expr = (): number => {
    let v = term();
    for (;;) {
      if (eat('+')) v += term();
      else if (eat('-')) v -= term();
      else return v;
    }
  };
  const term = (): number => {
    let v = unary();
    for (;;) {
      if (eat('*')) v *= unary();
      else if (eat('/')) v /= unary();
      else if (eat('%')) v %= unary();
      else return v;
    }
  };
  const unary = (): number => (eat('-') ? -unary() : eat('+') ? unary() : power());
  const power = (): number => {
    const base = atom();
    return eat('^') ? base ** unary() : base;
  };
  const atom = (): number => {
    if (eat('(')) {
      const v = expr();
      if (!eat(')')) throw new Error('Missing closing bracket');
      return v;
    }
    const m = /^(\d+(\.\d*)?|\.\d+)/.exec(s.slice(i));
    if (!m) throw new Error('Not a valid sum');
    i += m[0].length;
    return Number(m[0]);
  };

  const result = expr();
  if (i !== s.length || !Number.isFinite(result)) throw new Error('Not a valid sum');
  return Number(result.toPrecision(12));
}
