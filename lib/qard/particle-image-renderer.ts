import { particleImageFit, particleImageQuality } from './particle-image';

export type ParticleImageRenderer = {
  resize(): void;
  setPlaying(playing: boolean): void;
  dispose(): void;
};

// GPU-resident position/velocity buffers are exchanged each step. No particle
// positions cross back to JavaScript and no React state changes during a frame.
const simulationVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec4 state;
layout(location = 1) in vec4 seed;
uniform vec2 resolution;
uniform float time;
uniform float stepSize;
uniform vec4 pointer;
out vec4 nextState;

void main() {
  vec2 p = state.xy * resolution;
  vec2 velocity = state.zw;
  float age = fract(time / 200.0 + seed.z);
  float nearFactor = mix(0.75, 1.25, seed.w);
  // Long, evolving currents plus individual eddies: not a periodic global wave.
  vec2 q = p * 0.0005;
  float phase = time * 0.004;
  float angle = sin(q.x * 4.1 + phase) * 2.2
    + cos(q.y * 3.7 - phase * 0.73) * 2.0
    + sin((q.x + q.y) * 2.3 + phase * 0.47);
  float eddy = seed.z * 31.7 + seed.w * 93.1;
  vec2 flow = vec2(cos(angle + eddy), sin(angle - eddy));
  flow += 0.35 * vec2(sin(phase + q.y * 8.0), cos(phase + q.x * 7.0));
  velocity += flow * 0.05 * nearFactor * stepSize;

  vec2 offset = p - pointer.xy;
  float influence = pow(max(0.0, 1.0 - length(offset) / 100.0), 2.0);
  vec2 momentum = pointer.zw * 0.1;
  vec2 tangent = vec2(-offset.y, offset.x) / max(length(offset), 1.0);
  velocity += (momentum + tangent * length(momentum) * 0.22)
    * influence * nearFactor * stepSize;
  velocity *= pow(0.95, stepSize);
  p += velocity * stepSize;
  // Individual lifetimes softly replace displaced dust with the original image.
  if (age < stepSize / 200.0 || any(lessThan(p, vec2(-120.0)))
      || any(greaterThan(p, resolution + 120.0))) {
    p = seed.xy * resolution;
    velocity = vec2(0.0);
  }
  nextState = vec4(p / resolution, velocity);
  gl_Position = vec4(0.0);
}`;

const simulationFragment = `#version 300 es
precision mediump float;
out vec4 color;
void main() { color = vec4(0.0); }`;

const particleVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec4 state;
layout(location = 1) in vec4 seed;
uniform vec2 resolution;
uniform vec2 imageFit;
uniform float time;
uniform float pixelRatio;
uniform float pointSize;
out vec2 imageUV;
out float opacity;
void main() {
  gl_Position = vec4(state.x * 2.0 - 1.0, 1.0 - state.y * 2.0, 0.0, 1.0);
  float depth = mix(0.75, 1.25, seed.w);
  gl_PointSize = pointSize * depth * pixelRatio;
  imageUV = (seed.xy - 0.5) * imageFit + 0.5;
  float age = fract(time / 200.0 + seed.z);
  opacity = 0.85 * depth * smoothstep(0.0, 0.1, age)
    * (1.0 - smoothstep(0.72, 1.0, age));
}`;

const particleFragment = `#version 300 es
precision mediump float;
uniform sampler2D photograph;
in vec2 imageUV;
in float opacity;
out vec4 color;
void main() {
  if (any(lessThan(imageUV, vec2(0.0))) || any(greaterThan(imageUV, vec2(1.0)))) discard;
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  float edge = 1.0 - smoothstep(0.35, 1.0, radius);
  vec4 sampleColor = texture(photograph, imageUV);
  color = vec4(sampleColor.rgb, sampleColor.a * opacity * edge);
}`;

const imageVertex = `#version 300 es
precision highp float;
uniform vec2 imageFit;
out vec2 imageUV;
void main() {
  vec2 uv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  imageUV = (uv - 0.5) * imageFit + 0.5;
  gl_Position = vec4(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0);
}`;

const imageFragment = `#version 300 es
precision mediump float;
uniform sampler2D photograph;
in vec2 imageUV;
out vec4 color;
void main() {
  if (any(lessThan(imageUV, vec2(0.0))) || any(greaterThan(imageUV, vec2(1.0)))) discard;
  color = texture(photograph, imageUV);
}`;

export function createParticleImage(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  surface: HTMLElement,
): ParticleImageRenderer | undefined {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: false,
  });
  if (!gl) return;

  const programs: WebGLProgram[] = [];
  const buffers: WebGLBuffer[] = [];
  const vaos: WebGLVertexArrayObject[] = [];
  const texture = gl.createTexture();
  const feedback = gl.createTransformFeedback();
  let animation = 0;
  let disposed = false;
  let playing = false;
  let width = 1;
  let height = 1;
  let pixelRatio = 1;
  let fitted: [number, number] = [1, 1];
  let bounds = canvas.getBoundingClientRect();
  const quality = particleImageQuality(
    bounds.width,
    bounds.height,
    window.matchMedia('(pointer: coarse)').matches,
    navigator.hardwareConcurrency,
  );
  let count = quality.count;
  let frameInterval = 1000 / quality.fps;
  let lastFrame = 0;
  let time = 0;
  let sourceIndex = 0;
  let pointerX = -10_000;
  let pointerY = -10_000;
  let momentumX = 0;
  let momentumY = 0;
  let lastPointerTime = 0;
  let slowFrames = 0;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(animation);
    surface.removeEventListener('pointermove', onPointer);
    surface.removeEventListener('pointerleave', leavePointer);
    surface.removeEventListener('pointerup', releaseTouch);
    window.removeEventListener('scroll', updateBounds, true);
    for (const program of programs) gl.deleteProgram(program);
    for (const buffer of buffers) gl.deleteBuffer(buffer);
    for (const vao of vaos) gl.deleteVertexArray(vao);
    gl.deleteTexture(texture);
    gl.deleteTransformFeedback(feedback);
  };

  function program(vertex: string, fragment: string, feedbackOutput?: string) {
    const result = gl!.createProgram()!;
    programs.push(result);
    for (const [type, source] of [
      [gl!.VERTEX_SHADER, vertex],
      [gl!.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) {
        gl!.deleteShader(shader);
        throw new Error('Particle image shader unavailable');
      }
      gl!.attachShader(result, shader);
      // The program keeps its reference until linking, then releases the shader.
      gl!.deleteShader(shader);
    }
    if (feedbackOutput)
      gl!.transformFeedbackVaryings(
        result,
        [feedbackOutput],
        gl!.INTERLEAVED_ATTRIBS,
      );
    gl!.linkProgram(result);
    if (!gl!.getProgramParameter(result, gl!.LINK_STATUS))
      throw new Error('Particle image program unavailable');
    return result;
  }

  function updateBounds() {
    bounds = canvas.getBoundingClientRect();
  }
  function onPointer(event: PointerEvent) {
    if (!playing) return;
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const elapsed = event.timeStamp - lastPointerTime;
    if (elapsed > 0 && elapsed < 120) {
      const scale = 16.667 / Math.max(8, elapsed);
      momentumX = Math.max(-40, Math.min(40, (x - pointerX) * scale));
      momentumY = Math.max(-40, Math.min(40, (y - pointerY) * scale));
    }
    pointerX = x;
    pointerY = y;
    lastPointerTime = event.timeStamp;
  }
  function leavePointer() {
    lastPointerTime = 0;
  }
  function releaseTouch(event: PointerEvent) {
    if (event.pointerType !== 'mouse') leavePointer();
  }

  try {
    const simulation = program(
      simulationVertex,
      simulationFragment,
      'nextState',
    );
    const particles = program(particleVertex, particleFragment);
    const background = program(imageVertex, imageFragment);
    const uniforms = (target: WebGLProgram, names: string[]) =>
      Object.fromEntries(
        names.map((name) => [name, gl.getUniformLocation(target, name)]),
      );
    const sim = uniforms(simulation, [
      'resolution',
      'time',
      'stepSize',
      'pointer',
    ]);
    const draw = uniforms(particles, [
      'resolution',
      'imageFit',
      'time',
      'pixelRatio',
      'pointSize',
    ]);
    const baseFit = gl.getUniformLocation(background, 'imageFit');

    const seeds = new Float32Array(count * 4);
    const initial = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const offset = i * 4;
      seeds[offset] = initial[offset] = Math.random();
      seeds[offset + 1] = initial[offset + 1] = Math.random();
      seeds[offset + 2] = Math.random();
      seeds[offset + 3] = Math.random();
    }
    const seedBuffer = gl.createBuffer()!;
    buffers.push(seedBuffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    const states = [gl.createBuffer()!, gl.createBuffer()!];
    buffers.push(...states);
    for (const state of states) {
      gl.bindBuffer(gl.ARRAY_BUFFER, state);
      gl.bufferData(gl.ARRAY_BUFFER, initial, gl.DYNAMIC_COPY);
      const vao = gl.createVertexArray()!;
      vaos.push(vao);
      gl.bindVertexArray(vao);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    const resize = () => {
      updateBounds();
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      pixelRatio = Math.min(window.devicePixelRatio || 1, quality.dpr);
      const targetWidth = Math.round(width * pixelRatio);
      const targetHeight = Math.round(height * pixelRatio);
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }
      const fit =
        getComputedStyle(image).objectFit === 'contain' ? 'contain' : 'cover';
      fitted = particleImageFit(
        width,
        height,
        image.naturalWidth,
        image.naturalHeight,
        fit,
      );
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const render = (now: number) => {
      animation = 0;
      if (disposed || !playing) return;
      const elapsed = now - lastFrame;
      if (elapsed >= frameInterval - 1) {
        const step = lastFrame ? Math.min(2, elapsed / 16.667) : 1;
        // Drop the density when the device cannot sustain the requested cadence.
        // Buffers stay allocated; only the processed/drawn prefix becomes smaller.
        if (lastFrame && elapsed > frameInterval * 1.7) slowFrames++;
        else slowFrames = Math.max(0, slowFrames - 0.1);
        if (slowFrames > 25) {
          count = Math.max(24_000, Math.floor(count * 0.72));
          frameInterval = Math.max(frameInterval, 1000 / 30);
          slowFrames = 0;
        }
        lastFrame = now;
        time += step;
        gl.useProgram(simulation);
        gl.uniform2f(sim.resolution, width, height);
        gl.uniform1f(sim.time, time);
        gl.uniform1f(sim.stepSize, step);
        gl.uniform4f(sim.pointer, pointerX, pointerY, momentumX, momentumY);
        gl.bindVertexArray(vaos[sourceIndex]);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback);
        gl.bindBufferBase(
          gl.TRANSFORM_FEEDBACK_BUFFER,
          0,
          states[1 - sourceIndex],
        );
        gl.enable(gl.RASTERIZER_DISCARD);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, count);
        gl.endTransformFeedback();
        gl.disable(gl.RASTERIZER_DISCARD);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
        sourceIndex = 1 - sourceIndex;

        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.disable(gl.BLEND);
        gl.useProgram(background);
        gl.uniform2f(baseFit, ...fitted);
        gl.bindVertexArray(null);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(particles);
        gl.uniform2f(draw.resolution, width, height);
        gl.uniform2f(draw.imageFit, ...fitted);
        gl.uniform1f(draw.time, time);
        gl.uniform1f(draw.pixelRatio, pixelRatio);
        gl.uniform1f(
          draw.pointSize,
          Math.max(
            1.4,
            Math.min(2.4, Math.sqrt((width * height) / count) * 1.8),
          ),
        );
        gl.bindVertexArray(vaos[sourceIndex]);
        gl.drawArrays(gl.POINTS, 0, count);
        gl.bindVertexArray(null);
        momentumX *= Math.pow(0.78, step);
        momentumY *= Math.pow(0.78, step);
      }
      animation = requestAnimationFrame(render);
    };
    resize();
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) {
      throw new Error('Particle image resources unavailable');
    }
    surface.addEventListener('pointermove', onPointer, { passive: true });
    surface.addEventListener('pointerleave', leavePointer, { passive: true });
    surface.addEventListener('pointerup', releaseTouch, { passive: true });
    window.addEventListener('scroll', updateBounds, {
      passive: true,
      capture: true,
    });

    return {
      resize,
      setPlaying(value) {
        if (disposed || playing === value) return;
        playing = value;
        canvas.dataset.particlePlaying = String(value);
        cancelAnimationFrame(animation);
        animation = 0;
        lastFrame = 0;
        lastPointerTime = 0;
        momentumX = momentumY = 0;
        if (value) animation = requestAnimationFrame(render);
      },
      dispose,
    };
  } catch {
    dispose();
    return;
  }
}
