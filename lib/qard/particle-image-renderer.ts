import { particleImageFit, particleImageQuality } from './particle-image';
import { createParticleContact } from './particle-contact';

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
uniform vec4 contact;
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
  // Keep the idle image legible. Ambient eddies stay close to each source point;
  // the much stronger pointer impulse can genuinely tear the image apart.
  velocity += flow * 0.0125 * nearFactor * stepSize;
  velocity += (seed.xy * resolution - p) * 0.003 * stepSize;

  vec2 offset = p - pointer.xy;
  float influence = pow(max(0.0, 1.0 - length(offset) / 100.0), 2.0);
  vec2 momentum = pointer.zw * 0.1;
  vec2 tangent = vec2(-offset.y, offset.x) / max(length(offset), 1.0);
  velocity += (momentum + tangent * length(momentum) * 0.22)
    * influence * nearFactor * stepSize;
  if (contact.z > 0.001) {
    vec2 away = p - contact.xy;
    vec2 pad = away / vec2(contact.w, contact.w * 0.86);
    float distance = length(pad);
    float pressure = exp(-distance * distance * 2.0)
      * (1.0 - smoothstep(0.65, 1.0, distance));
    vec2 curl = vec2(-pad.y, pad.x)
      * sin(seed.z * 6.283 + time * 0.003) * 0.18;
    // Pressure disperses the actual image grains with a soft spatial edge.
    // The existing spring and damping gently reform the image after release.
    velocity += (pad + curl) * pressure
      * contact.z * 0.18 * nearFactor * stepSize;
  }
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
uniform float pointSpread;
out vec2 imageUV;
out float opacity;
void main() {
  // Fine, independently coloured grains share a simulated current. This keeps
  // the grain small on a large photograph without multiplying simulation memory.
  vec2 grain = (fract(seed.zw * vec2(123.34, 345.45)
    + float(gl_InstanceID) * vec2(0.754877, 0.56984)) - 0.5) * pointSpread;
  vec2 position = state.xy + grain / resolution;
  gl_Position = vec4(position.x * 2.0 - 1.0, 1.0 - position.y * 2.0, 0.0, 1.0);
  float depth = mix(0.75, 1.25, fract(seed.w + float(gl_InstanceID) * 0.618));
  gl_PointSize = pointSize * depth * pixelRatio;
  imageUV = (seed.xy + grain / resolution - 0.5) * imageFit + 0.5;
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
  let grains = 1;
  let fitted: [number, number] = [1, 1];
  let bounds = canvas.getBoundingClientRect();
  const quality = particleImageQuality(
    bounds.width,
    bounds.height,
    window.matchMedia('(pointer: coarse)').matches,
    navigator.hardwareConcurrency,
  );
  let count = quality.count;
  canvas.dataset.particleCount = String(count);
  let frameInterval = 1000 / quality.fps;
  let lastFrame = 0;
  let time = 0;
  let sourceIndex = 0;
  let pointerX = -10_000;
  let pointerY = -10_000;
  let momentumX = 0;
  let momentumY = 0;
  let lastPointerTime = 0;
  let activePointer: number | undefined;
  const contact = createParticleContact();
  let slowFrames = 0;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(animation);
    surface.removeEventListener('pointermove', onPointer);
    surface.removeEventListener('pointerdown', pressPointer);
    surface.removeEventListener('pointerleave', leavePointer);
    window.removeEventListener('pointerup', releasePointer);
    window.removeEventListener('pointercancel', releasePointer);
    window.removeEventListener('blur', leavePointer);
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
    if (!playing || event.isPrimary === false) return;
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
    if (event.pointerId === activePointer) contact.move(x, y);
  }
  function pressPointer(event: PointerEvent) {
    if (!playing || event.isPrimary === false || event.button !== 0) return;
    // A decorative image must never compete with navigation, form controls or
    // the browser's native scrolling. No preventDefault or pointer capture.
    const target = event.target as Element | null;
    if (
      target?.closest?.(
        'a, button, input, textarea, select, summary, [contenteditable], [role="button"], [role="slider"]',
      )
    )
      return;
    updateBounds();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (x < 0 || y < 0 || x > bounds.width || y > bounds.height) return;
    activePointer = event.pointerId;
    pointerX = x;
    pointerY = y;
    momentumX = momentumY = 0;
    lastPointerTime = event.timeStamp;
    contact.begin(
      x,
      y,
      performance.now(),
      Math.min(96, Math.max(64, bounds.width * 0.22)),
    );
  }
  function leavePointer() {
    lastPointerTime = 0;
    activePointer = undefined;
    contact.end(performance.now());
  }
  function releasePointer(event: PointerEvent) {
    if (event.pointerId !== activePointer) return;
    activePointer = undefined;
    contact.end(performance.now());
    if (event.pointerType !== 'mouse') leavePointer();
  }

  try {
    const simulation = program(
      simulationVertex,
      simulationFragment,
      'nextState',
    );
    const particles = program(particleVertex, particleFragment);
    const uniforms = (target: WebGLProgram, names: string[]) =>
      Object.fromEntries(
        names.map((name) => [name, gl.getUniformLocation(target, name)]),
      );
    const sim = uniforms(simulation, [
      'resolution',
      'time',
      'stepSize',
      'pointer',
      'contact',
    ]);
    const draw = uniforms(particles, [
      'resolution',
      'imageFit',
      'time',
      'pixelRatio',
      'pointSize',
      'pointSpread',
    ]);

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
    // The photograph is NEVER drawn as a background. Every visible image pixel
    // comes from the coloured points; dispersion reveals this opaque backdrop.
    gl.clearColor(10 / 255, 10 / 255, 10 / 255, 1);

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
      grains = Math.min(
        4,
        Math.max(1, Math.ceil((width * height * 1.6) / quality.count)),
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
          canvas.dataset.particleCount = String(count);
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
        const pressure = contact.update(now);
        gl.uniform4f(
          sim.contact,
          pressure[0],
          pressure[1],
          pressure[2],
          pressure[3],
        );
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
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(particles);
        gl.uniform2f(draw.resolution, width, height);
        gl.uniform2f(draw.imageFit, ...fitted);
        gl.uniform1f(draw.time, time);
        gl.uniform1f(draw.pixelRatio, pixelRatio);
        gl.uniform1f(draw.pointSpread, Math.sqrt((width * height) / count) * 2);
        gl.uniform1f(
          draw.pointSize,
          Math.max(
            1.2,
            Math.min(3, Math.sqrt((width * height) / (count * grains)) * 2.6),
          ),
        );
        gl.bindVertexArray(vaos[sourceIndex]);
        gl.drawArraysInstanced(gl.POINTS, 0, count, grains);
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
    surface.addEventListener('pointerdown', pressPointer, { passive: true });
    surface.addEventListener('pointerleave', leavePointer, { passive: true });
    window.addEventListener('pointerup', releasePointer, { passive: true });
    window.addEventListener('pointercancel', releasePointer, { passive: true });
    window.addEventListener('blur', leavePointer);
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
        activePointer = undefined;
        contact.reset();
        momentumX = momentumY = 0;
        // Paint before revealing the canvas: the fallback photograph can then
        // be hidden without a blank frame or an image beneath the particle field.
        if (value) render(performance.now());
      },
      dispose,
    };
  } catch {
    dispose();
    return;
  }
}
