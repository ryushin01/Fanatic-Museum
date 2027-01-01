import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { readShaders } from './shaders';

describe('블랙홀 셰이더 파일', () => {
  it('다섯 셰이더를 읽고, 모두 GLSL ES 3.00 머리로 시작한다', () => {
    const shaders = readShaders(readFileSync('public/blackhole-ref/horizon.glsl', 'utf8'));
    for (const source of Object.values(shaders)) expect(source).toMatch(/^#version 300 es\n/);
    expect(shaders.lens).toContain('uniform sampler2D uPage');
    expect(shaders.emission.match(/#version/g)).toHaveLength(1);
  });

  it('빠진 셰이더가 있으면 알린다', () => {
    expect(() => readShaders('//// common\n#version 300 es\n')).toThrow('quad');
  });
});
