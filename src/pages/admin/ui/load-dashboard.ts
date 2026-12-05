let loading: Promise<void> | undefined;

/**
 * 대시보드의 움직임(캔버스 장면, 계기판, 노드 그래프)은 aintronerd.com 원본 모듈(public/admin-ref/src)이 그립니다.
 * 번들에 넣지 않고 정적 파일 그대로 <script type="module">로 한 번만 불러옵니다. 화면 마크업이 먼저 그려진 뒤에 불러야 합니다.
 */
export function loadDashboard(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = '/admin-ref/src/concept.js';
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener(
      'error',
      () => {
        loading = undefined;
        script.remove();
        reject(new Error('concept.js를 불러오지 못했습니다.'));
      },
      { once: true },
    );
    document.body.append(script);
  });
  return loading;
}
