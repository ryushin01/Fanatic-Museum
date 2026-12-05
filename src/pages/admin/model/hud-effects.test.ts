import { describe, expect, it } from 'vitest';

import { parseSbsSteps, revealedCount, sbsKeyframes, scrambleText, typedText } from './hud-effects';

describe('scrambleText', () => {
  it('앞부분은 원문, 뒷부분은 같은 길이의 기호이고 다 풀리면 원문이다', () => {
    const out = scrambleText('hello', 2, () => 0);
    expect(out.slice(0, 2)).toBe('he');
    expect(out).toHaveLength(5);
    expect(out.slice(2)).toBe('...');
    expect(scrambleText('hello', 5, () => 0)).toBe('hello');
    expect(scrambleText('hello', 9, () => 0.99)).toBe('hello');
  });

  it('경과 시간으로 풀린 글자 수를 센다', () => {
    expect(revealedCount(-10)).toBe(0);
    expect(revealedCount(39)).toBe(0);
    expect(revealedCount(400)).toBe(10);
  });
});

describe('typedText', () => {
  const phrases = ['ab', 'xyz'];
  const opts = { typeMs: 10, holdMs: 100, backspaceMs: 5, gapMs: 20 };

  it('한 글자씩 치고, 보여 주고, 지운 뒤 다음 문구로 넘어간다', () => {
    expect(typedText(0, phrases, opts)).toBe('');
    expect(typedText(10, phrases, opts)).toBe('a');
    expect(typedText(20, phrases, opts)).toBe('ab');
    expect(typedText(100, phrases, opts)).toBe('ab');
    expect(typedText(125, phrases, opts)).toBe('a');
    expect(typedText(131, phrases, opts)).toBe('');
    // 첫 문구 한 바퀴는 20 + 100 + 10 + 20 = 150ms
    expect(typedText(150 + 30, phrases, opts)).toBe('xyz');
  });

  it('반복하고, 문구가 없으면 빈 문자열이다', () => {
    const cycle = 150 + (30 + 100 + 15 + 20);
    expect(typedText(cycle + 10, phrases, opts)).toBe('a');
    expect(typedText(-1, phrases, opts)).toBe(typedText(cycle - 1, phrases, opts));
    expect(typedText(5, [], opts)).toBe('');
  });

  it('옵션을 주지 않아도 첫 문구를 친다', () => {
    expect(typedText(130, ['abcdef'])).toBe('ab');
  });
});

describe('Tilda 단계별 애니메이션', () => {
  it('작은따옴표 JSON을 읽고 빠진 값은 기본값으로 채운다', () => {
    const steps = parseSbsSteps(
      "[{'ti':'0','mx':'0','my':'0'},{'ti':2000,'my':-3200,'ro':360,'op':'0.5'}]",
    );
    expect(steps).toEqual([
      { ti: 0, mx: 0, my: 0, sx: 1, sy: 1, op: 1, ro: 0 },
      { ti: 2000, mx: 0, my: -3200, sx: 1, sy: 1, op: 0.5, ro: 360 },
    ]);
  });

  it('없거나 깨진 값은 빈 배열이다', () => {
    expect(parseSbsSteps(null)).toEqual([]);
    expect(parseSbsSteps('{깨짐')).toEqual([]);
    expect(parseSbsSteps('{"a":1}')).toEqual([]);
    expect(parseSbsSteps("[1, {'ti':'x'}]")).toEqual([
      { ti: 0, mx: 0, my: 0, sx: 1, sy: 1, op: 1, ro: 0 },
      { ti: 0, mx: 0, my: 0, sx: 1, sy: 1, op: 1, ro: 0 },
    ]);
  });

  it('키프레임의 offset은 누적 시간 비율이다', () => {
    const result = sbsKeyframes(
      parseSbsSteps("[{'ti':'0'},{'ti':2000,'my':-3200},{'ti':1000,'my':-3200}]"),
    );
    expect(result?.duration).toBe(3000);
    expect(result?.keyframes.map((k) => k.offset)).toEqual([0, 2 / 3, 1]);
    expect(result?.keyframes[1]?.transform).toBe(
      'translate(0px, -3200px) scale(1, 1) rotate(0deg)',
    );
  });

  it('움직일 단계가 없으면 null이다', () => {
    expect(sbsKeyframes([])).toBeNull();
    expect(sbsKeyframes(parseSbsSteps("[{'ti':'0'},{'ti':'0'}]"))).toBeNull();
  });
});
