import { describe, expect, it } from 'vitest';
import { availableEntries } from './available.mjs';

const entries = [
  { key: 'yandere-1', file: 'yandere-1.jpg' },
  { key: 'yandere-2', file: 'yandere-2.jpg' },
  { key: 'steam-3', file: 'steam-3.jpg' },
];

describe('availableEntries', () => {
  it('원본이 보관함에 있는 항목을 남긴다', () => {
    const files = new Set(['yandere-2.jpg']);

    expect(availableEntries(entries, files, new Map())).toEqual([entries[1]]);
  });

  it('원본을 옮겼어도 변환본이 남아 있으면 남긴다', () => {
    const kept = new Map([['steam-3', { key: 'steam-3' }]]);

    expect(availableEntries(entries, new Set(), kept)).toEqual([entries[2]]);
  });

  it('원본도 변환본도 없으면 뺀다', () => {
    expect(availableEntries(entries, new Set(), new Map())).toEqual([]);
  });
});
