/*
 * 무대: 사이트 상자를 캔버스 안으로 옮겨 그리기 재료로 만들고, 끄면 제자리로 돌려놓습니다.
 *
 * 레퍼런스는 스크롤 없는 한 화면이지만 우리 화면은 길게 스크롤됩니다. 그래서
 * - 화면 크기의 캔버스를 고정해 두고, 그 안의 스크롤 상자에 사이트를 넣습니다(머리글 고정도 그 안에서 그대로 됩니다).
 * - 사이트가 있던 바깥 상자는 같은 높이로 남겨 문서의 길이·스크롤 막대·스크롤 되살리기가 그대로 되게 합니다.
 * - 문서 스크롤과 안쪽 스크롤을 서로 맞춥니다(찾기·초점 이동처럼 안쪽이 먼저 움직이는 일도 있습니다).
 */
import './html-in-canvas';

export interface Stage {
  canvas: HTMLCanvasElement;
  /** 그리기 재료가 되는 화면 크기 상자 */
  page: HTMLElement;
  mount(): void;
  unmount(): void;
  /** 바깥 상자의 높이를 지금 사이트에 맞춥니다. 화면을 옮긴 직후에는 기다리지 않고 부릅니다. */
  keepHeight(): void;
  /** 화면 크기(CSS px). 스크롤 막대는 뺍니다. */
  size(): { width: number; height: number };
}

export function createStage(
  slot: HTMLElement,
  site: HTMLElement,
  onScroll: () => void,
  onResize: () => void,
): Stage {
  const root = document.documentElement;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('content', 'drawable');
  canvas.dataset.blackHole = 'stage';
  const page = document.createElement('div');
  page.setAttribute('drawable', '');
  const scroller = document.createElement('div');
  page.append(scroller);
  canvas.append(page);

  // 서로 맞추다 되돌이가 생기지 않게, 내가 옮긴 값은 걸러 냅니다.
  let fromDocument = -1;
  let fromInner = -1;
  let controller: AbortController | null = null;
  let observer: ResizeObserver | null = null;

  function syncInner() {
    if (Math.abs(window.scrollY - fromInner) < 1) return;
    fromInner = -1;
    if (Math.abs(scroller.scrollTop - window.scrollY) < 0.5) return;
    scroller.scrollTo({ top: window.scrollY, behavior: 'instant' });
    fromDocument = scroller.scrollTop;
  }

  function syncDocument() {
    if (Math.abs(scroller.scrollTop - fromDocument) < 1) return;
    fromDocument = -1;
    fromInner = scroller.scrollTop;
    window.scrollTo({ top: scroller.scrollTop, behavior: 'instant' });
  }

  const keepHeight = () => {
    slot.style.height = `${site.offsetHeight}px`;
  };

  const size = () => ({ width: root.clientWidth, height: window.innerHeight });

  return {
    canvas,
    page,
    size,
    keepHeight,
    mount() {
      const top = window.scrollY;
      keepHeight();
      slot.after(canvas);
      // 초점·애니메이션·영상 재생을 지키며 옮깁니다(HTML-in-Canvas가 있는 브라우저에는 늘 있음).
      scroller.moveBefore(site, null);
      fromInner = -1;
      scroller.scrollTo({ top, behavior: 'instant' });
      fromDocument = scroller.scrollTop;
      root.dataset.blackHole = 'on';
      observer = new ResizeObserver(keepHeight);
      observer.observe(site);
      controller = new AbortController();
      const { signal } = controller;
      window.addEventListener(
        'scroll',
        () => {
          syncInner();
          onScroll();
        },
        { signal },
      );
      scroller.addEventListener('scroll', syncDocument, { signal });
      window.addEventListener('resize', onResize, { signal });
    },
    unmount() {
      controller?.abort();
      observer?.disconnect();
      const top = scroller.scrollTop;
      slot.moveBefore(site, null);
      canvas.remove();
      slot.removeAttribute('style');
      delete root.dataset.blackHole;
      window.scrollTo({ top, behavior: 'instant' });
    },
  };
}
