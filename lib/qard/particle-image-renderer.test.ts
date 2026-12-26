import { afterEach, expect, it, vi } from 'vitest';
import { createParticleImage } from './particle-image-renderer';

afterEach(() => vi.unstubAllGlobals());

it('reconstructs the image exclusively with points on an opaque background and releases its resources', () => {
  const gl: Record<string, unknown> = {
    VERTEX_SHADER: 35633,
    FRAGMENT_SHADER: 35632,
    COMPILE_STATUS: 35713,
    LINK_STATUS: 35714,
    INTERLEAVED_ATTRIBS: 35980,
    ARRAY_BUFFER: 34962,
    STATIC_DRAW: 35044,
    DYNAMIC_COPY: 35050,
    FLOAT: 5126,
    TEXTURE0: 33984,
    TEXTURE_2D: 3553,
    TEXTURE_MIN_FILTER: 10241,
    TEXTURE_MAG_FILTER: 10240,
    LINEAR: 9729,
    TEXTURE_WRAP_S: 10242,
    TEXTURE_WRAP_T: 10243,
    CLAMP_TO_EDGE: 33071,
    RGBA: 6408,
    UNSIGNED_BYTE: 5121,
    DEPTH_TEST: 2929,
    NO_ERROR: 0,
    TRANSFORM_FEEDBACK: 36386,
    TRANSFORM_FEEDBACK_BUFFER: 35982,
    RASTERIZER_DISCARD: 35977,
    POINTS: 0,
    COLOR_BUFFER_BIT: 16384,
    BLEND: 3042,
    SRC_ALPHA: 770,
    ONE_MINUS_SRC_ALPHA: 771,
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getUniformLocation: (_: unknown, name: string) => name,
    getError: () => 0,
    isContextLost: () => false,
  };
  for (const name of [
    'createProgram',
    'createShader',
    'createBuffer',
    'createVertexArray',
    'createTexture',
    'createTransformFeedback',
  ]) {
    gl[name] = vi.fn(() => ({}));
  }
  for (const name of [
    'shaderSource',
    'compileShader',
    'attachShader',
    'deleteShader',
    'transformFeedbackVaryings',
    'linkProgram',
    'bindBuffer',
    'bufferData',
    'bindVertexArray',
    'enableVertexAttribArray',
    'vertexAttribPointer',
    'activeTexture',
    'bindTexture',
    'texParameteri',
    'texImage2D',
    'disable',
    'clearColor',
    'viewport',
    'useProgram',
    'uniform2f',
    'uniform1f',
    'uniform4f',
    'bindTransformFeedback',
    'bindBufferBase',
    'enable',
    'beginTransformFeedback',
    'drawArrays',
    'endTransformFeedback',
    'clear',
    'blendFunc',
    'drawArraysInstanced',
    'deleteProgram',
    'deleteBuffer',
    'deleteVertexArray',
    'deleteTexture',
    'deleteTransformFeedback',
  ])
    gl[name] = vi.fn();
  const canvas = {
    width: 0,
    height: 0,
    dataset: {},
    getContext: () => gl,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
  };
  const surface = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal('window', {
    matchMedia: () => ({ matches: false }),
    devicePixelRatio: 1,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  vi.stubGlobal('navigator', { hardwareConcurrency: 8 });
  vi.stubGlobal('getComputedStyle', () => ({ objectFit: 'cover' }));
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn(() => 1),
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const renderer = createParticleImage(
    canvas as unknown as HTMLCanvasElement,
    { naturalWidth: 1200, naturalHeight: 1800 } as HTMLImageElement,
    surface as unknown as HTMLElement,
  )!;
  renderer.setPlaying(true);
  // A full-screen textured triangle would turn the effect back into an overlay.
  expect(gl.drawArrays).toHaveBeenCalledExactlyOnceWith(gl.POINTS, 0, 24_000);
  expect(gl.drawArraysInstanced).toHaveBeenCalledExactlyOnceWith(
    gl.POINTS,
    0,
    24_000,
    1,
  );
  expect(gl.clearColor).toHaveBeenCalledWith(10 / 255, 10 / 255, 10 / 255, 1);
  renderer.setPlaying(false);
  renderer.dispose();
  renderer.dispose();
  expect(gl.deleteProgram).toHaveBeenCalledTimes(2);
  expect(gl.deleteBuffer).toHaveBeenCalledTimes(3);
  expect(gl.deleteVertexArray).toHaveBeenCalledTimes(2);
  expect(gl.deleteTexture).toHaveBeenCalledOnce();
  expect(gl.deleteTransformFeedback).toHaveBeenCalledOnce();
});
