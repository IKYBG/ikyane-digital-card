import { afterEach, expect, it, vi } from 'vitest';
import { createParticleImage } from './particle-image-renderer';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup() {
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
  const browserWindow = {
    matchMedia: () => ({ matches: false }),
    devicePixelRatio: 1,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal('window', browserWindow);
  vi.stubGlobal('navigator', { hardwareConcurrency: 8 });
  vi.stubGlobal('getComputedStyle', () => ({ objectFit: 'cover' }));
  let nextFrame: FrameRequestCallback;
  const clock = { now: 1000 };
  vi.spyOn(performance, 'now').mockImplementation(() => clock.now);
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((frame: FrameRequestCallback) => {
      nextFrame = frame;
      return 1;
    }),
  );
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const renderer = createParticleImage(
    canvas as unknown as HTMLCanvasElement,
    { naturalWidth: 1200, naturalHeight: 1800 } as HTMLImageElement,
    surface as unknown as HTMLElement,
  )!;
  return {
    renderer,
    gl,
    surface,
    browserWindow,
    clock,
    frame(now: number) {
      clock.now = now;
      nextFrame(now);
    },
    event(name: string, event: object, global = false) {
      const registrations = global
        ? browserWindow.addEventListener
        : surface.addEventListener;
      const handler = registrations.mock.calls.find(
        ([type]) => type === name,
      )?.[1] as (event: object) => void;
      handler(event);
    },
    pressure() {
      return vi
        .mocked(gl.uniform4f as (...args: unknown[]) => void)
        .mock.calls.filter(([name]) => name === 'contact')
        .at(-1)!
        .slice(1) as number[];
    },
  };
}

it('reconstructs the image exclusively with points on an opaque background and releases its resources', () => {
  const { renderer, gl } = setup();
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

function touch(overrides: object = {}) {
  return {
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    clientX: 40,
    clientY: 50,
    timeStamp: 1000,
    target: { closest: () => null },
    preventDefault: vi.fn(),
    ...overrides,
  };
}

it('animates even a stationary brief tap, follows a held finger and releases on native scroll cancellation', () => {
  const s = setup();
  s.renderer.setPlaying(true);
  const down = touch();
  s.event('pointerdown', down);
  s.clock.now = 1008;
  s.event('pointerup', touch(), true);
  s.frame(1050);
  expect(s.pressure().slice(0, 2)).toEqual([40, 50]);
  expect(s.pressure()[2]).toBeGreaterThan(0);
  expect(down.preventDefault).not.toHaveBeenCalled();

  s.clock.now = 1100;
  s.event('pointerdown', touch());
  s.event('pointermove', touch({ clientX: 65, clientY: 70, timeStamp: 1130 }));
  s.frame(1180);
  expect(s.pressure().slice(0, 2)).toEqual([65, 70]);
  expect(s.pressure()[2]).toBeGreaterThan(0);
  s.clock.now = 1180;
  s.event('pointercancel', touch(), true);
  s.frame(7000);
  expect(s.pressure()[2]).toBeLessThan(0.001);
  expect(s.surface.addEventListener).toHaveBeenCalledWith(
    'pointerdown',
    expect.any(Function),
    { passive: true },
  );
  expect(s.browserWindow.addEventListener).toHaveBeenCalledWith(
    'pointercancel',
    expect.any(Function),
    { passive: true },
  );
  s.renderer.dispose();
  expect(s.browserWindow.removeEventListener).toHaveBeenCalledWith(
    'pointercancel',
    expect.any(Function),
  );
});

it('ignores controls, secondary touches and presses outside the image, and clears pressure when suspended', () => {
  const s = setup();
  s.renderer.setPlaying(true);
  for (const down of [
    touch({ target: { closest: () => ({}) } }),
    touch({ isPrimary: false, pointerId: 2 }),
    touch({ button: 2 }),
    touch({ clientX: 150 }),
  ])
    s.event('pointerdown', down);
  s.frame(1050);
  expect(s.pressure()[2]).toBe(0);
  s.event('pointerdown', touch());
  s.frame(1150);
  expect(s.pressure()[2]).toBeGreaterThan(0);
  s.renderer.setPlaying(false);
  s.renderer.setPlaying(true);
  expect(s.pressure()[2]).toBe(0);
  s.renderer.dispose();
});

it('sends independent recent touch fields to the GPU instead of erasing the preceding gesture', () => {
  const s = setup();
  s.renderer.setPlaying(true);
  s.event('pointerdown', touch({ clientX: 10, clientY: 10 }));
  s.clock.now = 1010;
  s.event('pointerup', touch(), true);
  s.clock.now = 1150;
  s.event('pointerdown', touch({ clientX: 90, clientY: 90 }));
  s.clock.now = 1160;
  s.event('pointerup', touch(), true);
  s.frame(1250);
  const packets = vi.mocked(s.gl.uniform4f as (...args: unknown[]) => void).mock
    .calls;
  expect(
    Number(packets.filter(([name]) => name === 'contact').at(-1)![3]),
  ).toBeGreaterThan(0);
  expect(
    Number(packets.filter(([name]) => name === 'contact1').at(-1)![3]),
  ).toBeGreaterThan(0);
  s.renderer.dispose();
});
