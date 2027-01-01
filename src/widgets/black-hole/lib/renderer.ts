import { NA, NB, NP } from '../model/physics';
import type { LightTables } from '../model/physics';

import { EMISSION, LAYER, VERTEX } from './shaders';

export interface DrawState {
  /** 배율(캔버스 px 기준: CSS 배율 × 화소 배율) */
  scale: number;
  /** 지난 시간(초). 가스 줄무늬가 이 값으로 흐릅니다. */
  time: number;
  /** 페이지 바탕색(0~1) */
  paper: [number, number, number];
}

export interface Layers {
  /** 두 캔버스의 픽셀 크기를 맞춥니다. */
  resize(pixels: number): void;
  draw(state: DrawState): void;
  dispose(): void;
}

interface Program {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

function compile(gl: WebGL2RenderingContext, fragment: string): Program {
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? '');
    return s;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
  gl.bindAttribLocation(program, 0, 'p');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? '');
  const uniforms: Program['uniforms'] = {};
  const count: number = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
  }
  return { program, uniforms };
}

/** 한 층(캔버스 하나)을 그리는 쪽. pass 0은 곱하기 층, 1은 더하기 층입니다. */
function createLayer(canvas: HTMLCanvasElement, tables: LightTables, pass: 0 | 1) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
  });
  if (!gl) return null;
  const layer = compile(gl, LAYER);
  const emission = compile(gl, EMISSION);

  const quad = gl.createVertexArray();
  gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // 원반 표: (충돌 매개변수, 각도) → u. 반정밀도 실수라 이웃 칸과 섞어 읽을 수 있습니다.
  const table = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, table);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, NB, NP, 0, gl.RED, gl.FLOAT, tables.tab);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ] as const)
    gl.texParameteri(gl.TEXTURE_2D, name, value);

  // 블랙홀이 내는 빛을 256칸에 그려 두는 그림. 밉 사슬(9단)이 번짐입니다.
  const light = gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, light);
  gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA8, 256, 256);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ] as const)
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, light, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.disable(gl.BLEND);

  return {
    draw({ scale, time, paper }: DrawState) {
      if (gl.isContextLost()) return;
      gl.bindVertexArray(quad);
      // 1) 내는 빛을 작게 그리고 밉을 만듭니다.
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, 256, 256);
      gl.useProgram(emission.program);
      gl.uniform1i(emission.uniforms.uTab ?? null, 1);
      gl.uniform1f(emission.uniforms.uT ?? null, time);
      gl.uniform1f(emission.uniforms.uFl ?? null, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, light);
      gl.generateMipmap(gl.TEXTURE_2D);
      // 2) 이 층을 그립니다.
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(layer.program);
      const u = layer.uniforms;
      gl.uniform1i(u.uTab ?? null, 1);
      gl.uniform1i(u.uEm ?? null, 3);
      gl.uniform1i(u.uPass ?? null, pass);
      gl.uniform2f(u.uRes ?? null, canvas.width, canvas.height);
      gl.uniform1f(u.uS ?? null, scale);
      gl.uniform1f(u.uT ?? null, time);
      gl.uniform1f(u.uFl ?? null, 0);
      gl.uniform3fv(u.uPaper ?? null, paper);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/**
 * 곱하기 층과 더하기 층을 그리는 쪽을 만듭니다.
 * WebGL2가 없거나 셰이더를 만들지 못하면 null을 돌려주고, 부르는 쪽은 CSS로 그린 그림자만 씁니다.
 */
export function createLayers(
  multiply: HTMLCanvasElement,
  add: HTMLCanvasElement,
  tables: LightTables,
): Layers | null {
  // 표 크기가 셰이더의 상수와 어긋나면 그림이 틀어지므로 먼저 확인합니다.
  if (tables.tab.length !== NB * NP || tables.al.length !== NA) return null;
  try {
    const first = createLayer(multiply, tables, 0);
    const second = first && createLayer(add, tables, 1);
    if (!first || !second) {
      first?.dispose();
      return null;
    }
    return {
      resize(pixels) {
        for (const canvas of [multiply, add]) {
          if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
        }
      },
      draw(state) {
        first.draw(state);
        second.draw(state);
      },
      dispose() {
        first.dispose();
        second.dispose();
      },
    };
  } catch {
    return null;
  }
}
