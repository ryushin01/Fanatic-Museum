/*
 * 셰이더는 레퍼런스의 글자 그대로라 소리 스크립트처럼 정적 파일(public/blackhole-ref/horizon.glsl)로 두고, 켤 때만 받습니다.
 */
const SRC = '/blackhole-ref/horizon.glsl';

export interface Shaders {
  /** 화면을 덮는 네모 */
  quad: string;
  /** 굽은 페이지 + 그림자 + 번짐 + 원반 */
  lens: string;
  /** 블랙홀이 내는 빛만 작게(밉맵이 번짐이 됨) */
  emission: string;
  /** 삼킨 조각 */
  strandVertex: string;
  strand: string;
}

/** "//// 이름" 줄로 나뉜 묶음을 읽습니다. 빠진 것이 있으면 오류입니다. */
export function readShaders(text: string): Shaders {
  const parts = new Map(
    text
      .split('//// ')
      .slice(1)
      .map((part) => [part.slice(0, part.indexOf('\n')), part.slice(part.indexOf('\n') + 1)]),
  );
  const get = (name: string) => {
    const part = parts.get(name);
    if (!part) throw new Error(`블랙홀 셰이더 없음: ${name}`);
    return part;
  };
  const common = get('common');
  return {
    quad: get('quad'),
    lens: common + get('lens'),
    emission: common + get('emission'),
    strandVertex: get('strandVertex'),
    strand: get('strand'),
  };
}

export const loadShaders = async () => readShaders(await (await fetch(SRC)).text());
