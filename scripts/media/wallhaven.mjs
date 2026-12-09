/**
 * Wallhaven 검색(공식 API, 로그인 없이 전체 이용가만)의 주소와 응답 변환(네트워크를 쓰지 않는 함수만 둡니다).
 * 사이트 제한(분당 45회)은 다운로더의 politeFetch 간격이 지킵니다.
 */

/** 한 출처에서 볼 기본 쪽 수(한 쪽 24장) */
export const WALLHAVEN_PAGES = 30;

/**
 * 검색 주소. 즐겨찾기 많은 순서, 전체 이용가(purity=100)만.
 * @param source.query 검색어
 * @param source.categories 100(일반)·010(애니)·001(사람)을 이어 쓴 3자리(기본 110)
 */
export function wallhavenUrl(source, page) {
  const params = new URLSearchParams({
    q: source.query,
    categories: source.categories ?? '110',
    purity: '100',
    sorting: 'favorites',
    order: 'desc',
    page: String(page),
  });
  return `https://wallhaven.cc/api/v1/search?${params}`;
}

/** 주소의 파일 확장자(없으면 jpg) */
function extensionOf(url) {
  const match = new URL(url).pathname.match(/\.([a-z0-9]{3,4})$/i);
  return match ? match[1].toLowerCase() : 'jpg';
}

/** 검색 응답의 data 배열을 다운로더 공통 형식의 후보 목록으로 바꿉니다. */
export function wallhavenItems(data) {
  return data.map((p) => ({
    key: `wallhaven-${p.id}`,
    fileUrl: p.path,
    ext: extensionOf(p.path),
    size: p.file_size,
    width: p.dimension_x,
    height: p.dimension_y,
    rating: 's',
    score: p.favorites,
    tags: [],
    page: p.url,
    origin: p.source || null,
    author: null,
  }));
}
