/*
 * HTML-in-Canvas(Chrome·Edge 157부터 기본으로 켜짐)의 타입. TypeScript에 아직 없어 쓰는 것만 적었습니다.
 * 지원하지 않는 브라우저에는 없으므로 모두 선택 항목입니다.
 */
declare global {
  interface HTMLCanvasElement {
    /** 안에 든 HTML을 어떻게 쓸지. drawable이면 그리기 재료가 됩니다. */
    content?: string;
    onpaint?: (() => void) | null;
    requestPaint?(): void;
    getElementImageDefaultSize?(element: Element): { width: number; height: number };
    updateElementGeometry?(element: Element, options: { canvasTransform: DOMMatrix }): void;
  }
  interface WebGL2RenderingContext {
    texElementSubImage2D?(
      target: number,
      level: number,
      xoffset: number,
      yoffset: number,
      element: Element,
    ): void;
  }
}

export {};
