/*
 * 블랙홀 그리기(WebGL2). 레퍼런스의 그리기 부분을 옮겼습니다.
 * 페이지 그림(texPage)은 브라우저가 "바뀌었다"고 알릴 때만 새로 받고, 프레임마다 그 그림을 굽혀 그립니다.
 */
import './html-in-canvas';
import { BC, NA, NB, NP } from '../model/physics';
import type { LightTables } from '../model/physics';

import { FS_BLIT, FS_EMISSION, FS_LENS, FS_STRAND, VS, VS_STRAND } from './shaders';
import { FLOATS, MAX_INDICES, MAX_VERTICES } from './strands';
import type { Strands } from './strands';

/** 삼킨 글자를 떠 두는 사본의 세로 길이(화면 높이의 몇 배). 스크롤하며 삼켜도 서로 덮지 않게 넉넉히 둡니다. */
const SNAP_SCREENS = 3;

interface Program {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

export interface Frame {
  /** 블랙홀 가운데(CSS px)와 배율 */
  x: number;
  y: number;
  s: number;
  /** 시각(초)과 삼킬 때의 번쩍임 */
  t: number;
  flare: number;
  /** 돌려주기 시작한 시각. 아니면 −1 */
  ret: number;
  /** 문서 스크롤(CSS px) */
  scroll: number;
  /** 화면 너비(CSS px) */
  width: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Renderer = ReturnType<typeof createRenderer>;

export function createRenderer(
  gl: WebGL2RenderingContext,
  tables: LightTables,
  paper: () => readonly [number, number, number],
) {
  const canvas = gl.canvas;

  function program(vs: string, fs: string, names: string[]): Program {
    const p = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('셰이더를 만들지 못했습니다');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) ?? '셰이더 오류');
      }
      gl.attachShader(p, shader);
    }
    names.forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p) ?? '셰이더 연결 오류');
    }
    const u: Program['u'] = {};
    const count: number = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(p, i)?.name;
      if (name) u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  const lens = program(VS, FS_LENS, ['p']);
  const blit = program(VS, FS_BLIT, ['p']);
  const strand = program(VS_STRAND, FS_STRAND, ['a0', 'a1']);
  const emission = program(VS, FS_EMISSION, ['p']);

  const quad = gl.createVertexArray();
  gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  function filters(min: number, mag: number, wrapT: number = gl.CLAMP_TO_EDGE) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
  }

  function dataTexture(w: number, h: number, data: Float32Array, exact: boolean) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, exact ? gl.R32F : gl.R16F, w, h, 0, gl.RED, gl.FLOAT, data);
    const f = exact ? gl.NEAREST : gl.LINEAR;
    filters(f, f);
    return t;
  }
  const texTab = dataTexture(NB, NP, tables.tab, false);
  // 정확히 읽어야 누른 자리와 보이는 그림이 맞습니다.
  const texAl = dataTexture(NA, 1, tables.al, true);

  // 블랙홀이 내는 빛을 작게 그린 그림. 밉맵이 번짐이 됩니다.
  const texEm = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texEm);
  gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA8, 256, 256);
  filters(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  const fboEm = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboEm);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texEm, 0);

  const fboPage = gl.createFramebuffer();
  let texPage: WebGLTexture | null = null;
  let texSnap: WebGLTexture | null = null;
  let tw = 0;
  let th = 0;
  let snapHeight = 0;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  function allocate(w: number, h: number) {
    gl.deleteTexture(texPage);
    gl.deleteTexture(texSnap);
    tw = w;
    th = h;
    texPage = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texPage);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
    filters(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    if (aniso) {
      const max: number = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
    }
    const limit: number = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    snapHeight = h * Math.max(1, Math.min(SNAP_SCREENS, Math.floor(limit / h)));
    texSnap = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texSnap);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, snapHeight);
    filters(gl.LINEAR, gl.LINEAR, gl.REPEAT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fboPage);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texPage, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vertexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, MAX_VERTICES * FLOATS * 4, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, FLOATS * 4, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, FLOATS * 4, 16);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, MAX_INDICES * 4, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(null);

  return {
    /** 페이지 그림을 한 번이라도 받았는지 */
    get ready() {
      return texPage !== null;
    },

    /** 바뀐 페이지를 받습니다. 그림 크기가 바뀌었으면 true(떠 둔 조각을 버려야 함). */
    upload(page: HTMLElement): boolean {
      const size =
        canvas instanceof HTMLCanvasElement ? canvas.getElementImageDefaultSize?.(page) : undefined;
      const w = Math.round(size?.width ?? canvas.width);
      const h = Math.round(size?.height ?? canvas.height);
      if (!w || !h) return false;
      const resized = w !== tw || h !== th;
      if (resized) allocate(w, h);
      gl.bindTexture(gl.TEXTURE_2D, texPage);
      gl.texElementSubImage2D?.(gl.TEXTURE_2D, 0, 0, 0, page);
      gl.generateMipmap(gl.TEXTURE_2D);
      return resized;
    },

    /** 화면의 네모(CSS px)를 사본으로 떠 둡니다. 세로는 문서 좌표를 사본 높이로 접은 자리입니다. */
    snapshot(r: Rect, width: number, scroll: number): boolean {
      const d = tw / width;
      const x0 = Math.max(0, Math.floor(r.x * d) - 3);
      const y0 = Math.max(0, Math.floor(r.y * d) - 3);
      const x1 = Math.min(tw, Math.ceil((r.x + r.w) * d) + 3);
      const y1 = Math.min(th, Math.ceil((r.y + r.h) * d) + 3);
      if (x1 <= x0 || y1 <= y0) return false;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fboPage);
      gl.bindTexture(gl.TEXTURE_2D, texSnap);
      const offset = Math.round(scroll * d);
      // 사본의 아래 끝에 걸치면 위로 이어 둘로 나눠 복사합니다.
      for (let y = y0; y < y1;) {
        const to = (y + offset) % snapHeight;
        const rows = Math.min(y1 - y, snapHeight - to);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, to, x0, y, x1 - x0, rows);
        y += rows;
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      return true;
    },

    draw(f: Frame, strands: Strands) {
      if (!texPage) return;
      const W = canvas.width;
      const H = canvas.height;
      const d = W / f.width;
      const on = f.s >= 0.4;
      const color = paper();
      gl.disable(gl.BLEND);
      gl.bindVertexArray(quad);
      if (on) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fboEm);
        gl.viewport(0, 0, 256, 256);
        gl.useProgram(emission.p);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texTab);
        gl.uniform1i(emission.u.uTab!, 1);
        gl.uniform1f(emission.u.uT!, f.t);
        gl.uniform1f(emission.u.uFl!, f.flare);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, texEm);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.viewport(0, 0, W, H);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texPage);
      if (!on) {
        gl.useProgram(blit.p);
        gl.uniform1i(blit.u.uPage!, 0);
        gl.uniform2f(blit.u.uRes!, W, H);
      } else {
        const { p, u } = lens;
        gl.useProgram(p);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, texAl);
        gl.uniform1i(u.uPage!, 0);
        gl.uniform1i(u.uTab!, 1);
        gl.uniform1i(u.uAl!, 2);
        gl.uniform1i(u.uEm!, 3);
        gl.uniform2f(u.uRes!, W, H);
        gl.uniform2f(u.uHole!, f.x * d, f.y * d);
        gl.uniform1f(u.uS!, f.s * d);
        gl.uniform1f(u.uT!, f.t);
        gl.uniform1f(u.uFl!, f.flare);
        gl.uniform3fv(u.uPaper!, color);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (strands.indexCount && on) {
        const { p, u } = strand;
        gl.useProgram(p);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
        strands.send((data, from, count) =>
          gl.bufferSubData(gl.ARRAY_BUFFER, from * 4, data, from, count),
        );
        strands.sendIndices((data, from, count) =>
          gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, from * 4, data, from, count),
        );
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texSnap);
        gl.uniform1i(u.uSnap!, 0);
        gl.uniform2f(u.uRes!, W, H);
        gl.uniform2f(u.uHole!, f.x, f.y);
        gl.uniform2f(u.uHoleD!, f.x * d, f.y * d);
        gl.uniform2f(u.uTex!, tw, snapHeight);
        gl.uniform1f(u.uS!, f.s);
        gl.uniform1f(u.uSD!, f.s * d);
        gl.uniform1f(u.uT!, f.t);
        gl.uniform1f(u.uRet!, f.ret >= 0 ? f.ret : -1);
        gl.uniform1f(u.uDpr!, tw / f.width);
        gl.uniform1f(u.uScroll!, f.scroll);
        gl.uniform3fv(u.uPaper!, color);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawElements(gl.TRIANGLES, strands.indexCount, gl.UNSIGNED_INT, 0);
        gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
    },
  };
}

/** 삼키는 반지름(배율 1일 때): 그림자보다 조금 넓습니다. */
export const SWALLOW = BC * 1.3;
