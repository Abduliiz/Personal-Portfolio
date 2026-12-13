(() => {
  const canvas = document.querySelector("#field");
  const button = document.querySelector("#motion");
  const preview = document.querySelector("#preview");
  const context = canvas.getContext("2d");
  if (!context) return;
  const root = document.documentElement;
  const hero = document.querySelector("#hero");
  const heroInner = hero.querySelector(".hero-inner");
  const work = document.querySelector("#work");

  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const fullTurn = Math.PI * 2;
  const shadowScale = .117;
  const palette = [
    "rgba(80, 106, 158, .22)",
    "rgba(124, 155, 207, .37)",
    "rgba(176, 196, 234, .58)",
    "rgba(235, 213, 186, .72)",
    "rgba(251, 239, 218, .91)",
  ];

  let width, height, mobile, radius, flightDistance;
  const phone = document.querySelector(".phone-stage img");
  const timeline = document.querySelector(".timeline");
  const jobs = [...timeline.children];
  const spark = document.createElement("span");
  spark.className = "spark";
  spark.setAttribute("aria-hidden", "true");
  timeline.prepend(spark);
  const horizon = document.querySelector("#horizon");
  const orbitPaint = horizon.getContext("2d");
  let phoneX, trackTop, trackHeight, trackBottom, horizonTop, orbitWidth, orbitHeight, planet, mobileCenter;
  let settled = false;
  let lastIntroOpacity, lastReveal;
  let paused = motionPreference.matches;
  let frame = 0;
  let previousTime = 0;
  let time = 0;
  let tourTime = null;
  let scroll = window.scrollY;
  let cameraProgress = 0;
  const pointer = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  const mix = (a, b, t) => a + (b - a) * t;
  const wrap = (value, range) => (value % range + range) % range;
  const clamp = (value) => Math.max(0, Math.min(1, value));
  function ease(start, end, value) {
    const t = clamp((value - start) / (end - start));
    return t * t * (3 - 2 * t);
  }

  let seed = 173;
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function makeTexture(size) {
    const texture = document.createElement("canvas");
    texture.width = texture.height = size;
    return texture;
  }

  function makeGlow(color) {
    const texture = makeTexture(256);
    const paint = texture.getContext("2d");
    const gradient = paint.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, `rgba(${color}, .72)`);
    gradient.addColorStop(.14, `rgba(${color}, .48)`);
    gradient.addColorStop(.38, `rgba(${color}, .19)`);
    gradient.addColorStop(.72, `rgba(${color}, .045)`);
    gradient.addColorStop(1, `rgba(${color}, 0)`);
    paint.fillStyle = gradient;
    paint.fillRect(0, 0, 256, 256);
    return texture;
  }

  // Seeded, smoothly interpolated noise for interstellar dust and terrain.
  const values = Float32Array.from({ length: 65536 }, random);
  function noise2(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const a = ease(0, 1, x - i), b = ease(0, 1, y - j);
    const row = (i + j * 257) & 65535;
    return mix(mix(values[row], values[(row + 1) & 65535], a),
      mix(values[(row + 257) & 65535], values[(row + 258) & 65535], a), b);
  }

  function clouds(x, y) {
    let n = 0, weight = .46;
    for (let i = 0; i < 7; i++) {
      n += weight * noise2(x, y);
      const next = 1.71 * x - 1.25 * y;
      y = 1.25 * x + 1.71 * y;
      x = next;
      weight *= .56;
    }
    return n;
  }

  function makeDust() {
    const size = 768;
    const texture = makeTexture(size);
    const paint = texture.getContext("2d");
    const image = paint.createImageData(size, size);
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const x = col / size - .5, y = row / size - .5;
        const r = Math.sqrt(x * x + y * y);
        if (r > .5) continue;
        // Bend the dusty plane near the shadow, preserving clear space on the left.
        const warp = 1 - .008 / (.006 + r * r);
        const u = x * warp, v = y * warp + u * .19;
        const dust = clouds(6 * u + 4, 17 * v + 8 + noise2(u * 6, v * 20));
        const band = Math.exp(-Math.abs(v) * 13);
        const lanes = clouds(13 * u + dust, 54 * v + dust * 2);
        const amount = (1 - ease(.24, .5, r)) * (.25 + 1.5 * band)
          * (.11 + 3.4 * dust ** 3) * (.18 + 1.55 * lanes * lanes) * (.8 + .4 * random());
        const i = 4 * (row * size + col);
        const heat = band * ease(.33, .64, lanes);
        image.data[i] = (29 + 73 * heat) * amount;
        image.data[i + 1] = (43 + 29 * heat) * amount;
        image.data[i + 2] = (80 - 25 * heat) * amount;
        image.data[i + 3] = 255 * (1 - ease(.29, .50, r));
      }
    }
    paint.putImageData(image, 0, 0);
    return texture;
  }

  function makeSpiral(size) {
    const texture = makeTexture(size);
    const paint = texture.getContext("2d");
    paint.translate(size / 2, size / 2);
    const paths = palette.map(() => new Path2D());
    const edge = size * .48;

    for (let index = 0; index < 9300; index++) {
      const progress = .045 + .955 * random() ** 1.28;
      const arm = index % 4 / 4 * fullTurn;
      const spread = (random() + random() + random() - 1.5) * (.90 + progress * .47);
      const angle = arm + 5.6 * (1 - progress) ** 1.18 + spread + Math.sin(progress * 28 + arm) * .12;
      const distance = edge * progress;
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance;
      const tangent = angle - Math.atan(progress * 5.8);
      const length = (.2 + random() ** 2 * (.7 + progress)) * size / 1536;
      const dx = Math.cos(tangent) * length / 2;
      const dy = Math.sin(tangent) * length / 2;
      const brightness = (random() * .75 + (1 - progress) * .15 - Math.abs(spread) * .23) * 5;
      const path = paths[Math.max(0, Math.min(4, Math.floor(brightness)))];
      path.moveTo(x - dx, y - dy);
      path.lineTo(x + dx, y + dy);
    }

    paint.lineCap = "round";
    paths.forEach((path, index) => {
      paint.strokeStyle = palette[index];
      paint.lineWidth = (.66 + index * .16) * size / 1536;
      paint.stroke(path);
    });
    return texture;
  }

  // Trace rays in Schwarzschild coordinates. In units of GM/c², the inverse
  // radius u follows u″ = 3u² − u. Rays at equal impact distances share an orbit.
  function traceOrbits(maxImpact) {
    const samples = 256;
    const stride = 2 * samples + 1;
    const step = Math.PI / samples;
    const rayCount = Math.ceil(maxImpact * 100) + 2; // include the interpolation neighbor
    const orbits = new Float32Array(rayCount * stride);
    for (let ray = 1; ray < rayCount; ray++) {
      let previous = 0;
      let u = step / (ray / 100);
      for (let i = 1; i < stride && u > 0; i++) {
        // Captured rays stay inside the horizon when interpolating nearby samples.
        if (u >= .5) {
          orbits.fill(.5, ray * stride + i, (ray + 1) * stride);
          break;
        }
        orbits[ray * stride + i] = u;
        const next = 2 * u - previous + step * step * u * (3 * u - 1);
        previous = u;
        u = next;
      }
    }
    return { orbits, samples, stride };
  }

  function makeAccretionDisk() {
    // Keep the static lens detailed through the zoom without increasing
    // the number of animated pixels on each frame.
    const flowStep = matchMedia("(max-width: 42rem)").matches ? 2 : 3;
    const halfStep = Math.floor(flowStep / 2);
    const texture = makeTexture(768 * flowStep);
    texture.height = texture.width / 2;
    const paint = texture.getContext("2d");
    const image = paint.createImageData(texture.width, texture.height);
    const maxImpact = 31;
    const { orbits, samples, stride } = traceOrbits(maxImpact);
    const critical = Math.sqrt(27);
    const scale = 12 * critical / texture.width;
    const elevation = .076;
    const flow = makeTexture(texture.width / flowStep);
    flow.height = texture.height / flowStep;
    const flowPaint = flow.getContext("2d");
    const pixels = flowPaint.createImageData(flow.width, flow.height);
    const samplesInDisk = [];
    const grain = Float32Array.from({ length: 4096 }, () => random() - .5);
    function noise(t) {
      const i = Math.floor(t);
      return mix(grain[i & 4095], grain[(i + 1) & 4095], ease(0, 1, t - i));
    }

    for (let row = 0; row < texture.height; row++) {
      const y = (row + .5 - texture.height / 2) * scale;
      // Widen only the lower image near the disk plane. The shadow and
      // foreground band stay in their original screen coordinates.
      const flare = y > 0 ? 1 + 1.14 * Math.exp(-y / 1.05) : 1;
      const lowerVisibility = ease(.48, 1.56, y) / 2.3;
      for (let column = 0; column < texture.width; column++) {
        const x = (column + .5 - texture.width / 2) * scale;
        const impact = Math.sqrt(x * x + y * y);
        if (impact > maxImpact) continue;
        const edge = impact - critical;
        const shadow = 1 - ease(.12, 3.6, edge);
        let light = 0;
        let strongest = 0;
        let phase = 0;
        let innerWeight = 0;

        // The far disk and its secondary image appear where a ray bends back
        // across the equatorial plane. Hot gas on the approaching side brightens.
        for (let pass = 0; pass < 2; pass++) {
          // Near the critical curve, successive images of the disk collapse
          // into one unresolved band. Its smooth profile is added below.
          if (pass && (edge < .12 || !lowerVisibility)) continue;
          const rayX = pass ? x / flare : x;
          const distance = pass ? Math.sqrt(rayX * rayX + y * y) : impact;
          const crossing = Math.atan2(elevation * distance, y) * samples / Math.PI;
          const ray = distance * 100;
          const base = Math.floor(ray) * stride;
          const fraction = ray - Math.floor(ray);
          const position = crossing + pass * samples;
          const i = base + Math.floor(position);
          const part = position - Math.floor(position);
          const left = mix(orbits[i], orbits[i + 1], part);
          const right = mix(orbits[i + stride], orbits[i + stride + 1], part);
          const u = mix(left, right, fraction);
          if (u < 1 / 30 || u > 1 / 6) continue;
          const radius = 1 / u;
          const shift = Math.sqrt(1 - 3 * u) / (1 + rayX * u * Math.sqrt(u));
          const angle = Math.atan2(Math.abs(y), rayX * elevation);
          // Vary the hot filaments around each orbit and soften the inner edge.
          const eddy = Math.sin(angle * 5 + radius * .84) + .4 * Math.sin(angle * 13 - radius)
            + .18 * Math.sin(angle * 25 + radius * 4) + .08 * Math.sin(angle * 54 - radius * 7);
          // Estimate how much of the gas plane one texel covers. Filter the
          // finest filaments where the image is strongly compressed.
          const radial = (right - left) * 100;
          const angular = (orbits[i + 1] - orbits[i]) * samples / Math.PI
            * elevation * rayX / (y * y + (elevation * distance) ** 2);
          const footprint = scale * radius * radius * Math.sqrt(radial * radial + angular * angular);
          const turbulence = noise(radius * 1.7 + eddy * .49) * .73 * (1 - ease(.26, 1.1, footprint))
            + noise(radius * 8 + eddy * 1.5) * .55 * (1 - ease(.06, .32, footprint))
            + noise(radius * 19 + eddy * 3) * .37 * (1 - ease(.025, .11, footprint));
          const density = ease(6, 7.7, radius + eddy * .06) * (1 - ease(15, 30, radius));
          // Fade the secondary arc behind the foreground band at each join.
          const visibility = pass ? lowerVisibility * ease(.12, .55, distance - critical) : 1;
          const intensity = visibility * density * Math.max(.28, 1 + turbulence) * (8.4 * u) ** 2.25 * shift ** 2.85;
          light += intensity;
          if (intensity > strongest) {
            strongest = intensity;
            phase = (y < 0 ? -angle : angle) + pass * Math.PI + Math.log(radius) * 4.7 + eddy * .055 + turbulence * .23;
            innerWeight = 1 - ease(7, 18, radius);
          }
        }

        // Only resolved gas moves. Sample at the center of the flow texel,
        // before adding the rim, so the shadow never picks up sparkling dots.
        if (light > .012 && row % flowStep === halfStep && column % flowStep === halfStep) {
          const index = (Math.floor(row / flowStep) * flow.width + Math.floor(column / flowStep)) * 4;
          samplesInDisk.push({ index, phase, innerWeight, strength: 1 - Math.exp(-light * 3) });
        }
        // A narrow, resolved crest falls off quickly toward the shadow and
        // diffuses into the disk. The foreground gas occludes the rim.
        if (edge > -.7 && edge < 1.8) {
          const approaching = .5 - .5 * x / impact;
          const distance = edge - .045;
          const sigma = (distance < 0 ? .038 : .068) + .014 * approaching;
          const crest = Math.exp(-.5 * (distance / sigma) ** 2);
          const haze = Math.exp(-.5 * (distance / (distance < 0 ? .12 : .59)) ** 2);
          light += (.014 + .194 * approaching ** 1.6) * (crest + .35 * haze) * Math.exp(-light * 8);
        }
        const alpha = Math.max(shadow, 1 - Math.exp(-light * 5));
        if (alpha < .002) continue;
        const offset = (row * texture.width + column) * 4;
        image.data[offset] = 255 * (1 - Math.exp(-light * 3.5)) / alpha;
        image.data[offset + 1] = 1 + 253 * (1 - Math.exp(-light * 1.60)) / alpha;
        image.data[offset + 2] = 3 + 249 * (1 - Math.exp(-light * .78)) / alpha;
        image.data[offset + 3] = alpha * 255;
      }
    }
    paint.putImageData(image, 0, 0);
    const source = makeTexture(flow.width);
    source.height = flow.height;
    source.getContext("2d").drawImage(texture, 0, 0, source.width, source.height);
    paint.globalCompositeOperation = "screen";
    for (const blur of [4, 21, 54]) {
      paint.filter = "blur(" + blur * flowStep / 2 + "px)";
      paint.globalAlpha = blur > 30 ? .21 : .24;
      paint.drawImage(source, 0, 0, texture.width, texture.height);
    }
    // Keep the lens geometry fixed while bright and dim gas travels along it.
    function updateFlow(seconds) {
      for (const { index, phase, innerWeight, strength } of samplesInDisk) {
        const inner = Math.sin(phase * 3 - seconds * 3.9) + .48 * Math.sin(phase * 7 - seconds * 8.3);
        const outer = Math.sin(phase * 3 - seconds * 1.45) + .48 * Math.sin(phase * 5 - seconds * 2.8);
        const wave = mix(outer, inner, innerWeight);
        const bright = wave > 0;
        pixels.data[index] = bright ? 255 : 170;
        pixels.data[index + 1] = bright ? 241 : 72;
        pixels.data[index + 2] = bright ? 202 : 21;
        pixels.data[index + 3] = Math.abs(wave) * strength * (bright ? 116 : 56);
      }
      flowPaint.putImageData(pixels, 0, 0);
      return flow;
    }
    return { texture, updateFlow };
  }

  const dust = makeDust();
  const tunnelDust = makeTunnelDust();
  const spiral = makeSpiral(1792);
  const accretionDisk = makeAccretionDisk();
  const deepSpace = document.createElement("canvas");
  const spacePaint = deepSpace.getContext("2d");
  const blueGlow = makeGlow("72, 115, 195");
  const dustGlow = makeGlow("107, 72, 177");
  const seaGlow = makeGlow("77, 225, 208");
  const goldGlow = makeGlow("247, 156, 84");
  const coreGlow = makeGlow("224, 237, 255");
  const stars = Array.from({ length: 460 }, () => ({
    x: random(),
    y: random(),
    depth: random(),
    size: .42 + random() ** 3 * 1.28,
    phase: random() * fullTurn,
  }));
  const tunnelStars = Array.from({ length: 1000 }, () => ({
    angle: random() * fullTurn,
    depth: random(),
    radius: mix(.72, 1.37, random()),
  }));

  function drawGlow(texture, x, y, rx, ry, alpha, paint = context) {
    paint.globalAlpha = alpha;
    paint.drawImage(texture, x - rx, y - ry, rx * 2, ry * 2);
    paint.globalAlpha = 1;
  }

  function drawStars(focusX, focusY, fall) {
    const count = mobile ? 155 : stars.length;
    context.fillStyle = "#d9e8ff";
    for (let index = 0; index < count; index++) {
      const star = stars[index];
      const sx = wrap(star.x * (width + 40) - pointer.x * star.depth * 25, width + 40) - 20;
      const sy = wrap(star.y * (height + 40) + scroll * (.015 + star.depth * .09)
        - pointer.y * star.depth * 20, height + 40) - 20;
      const parallax = fall * fall * (.38 + star.depth * 2.4);
      const x = sx + (sx - focusX) * parallax;
      const y = sy + (sy - focusY) * parallax;
      if (x < -10 || x > width + 10 || y < -10 || y > height + 10) continue;
      const glow = .68 + .32 * Math.sin(time * (.60 + star.depth * 1.4) + star.phase);
      context.globalAlpha = (.20 + star.depth * .49) * glow;
      context.fillRect(x, y, star.size, star.size);

      if (parallax > .01) {
        context.strokeStyle = "#cedfff";
        context.lineWidth = star.size * .69;
        context.globalAlpha *= .6;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - (sx - focusX) * parallax * .12, y - (sy - focusY) * parallax * .12);
        context.stroke();
      }
      if (star.size > 1.58) {
        const spread = 3 + star.depth * 4;
        drawGlow(coreGlow, x, y, spread, spread, glow * .59);
        context.globalAlpha = glow * .38;
        context.fillRect(x - spread * .64, y, spread * 1.28, .55);
        context.fillRect(x, y - spread * .64, .55, spread * 1.28);
      }
    }
    context.globalAlpha = 1;
  }

  function drawGalaxy(x, y, size, tilt, flatten, skyVisible) {
    context.save();
    context.translate(x, y);
    context.rotate(tilt);
    if (skyVisible) {
      context.save();
      context.globalCompositeOperation = "screen";
      context.globalAlpha = .82;
      context.drawImage(dust, -size, -size, size * 2, size * 2);
      context.scale(1, flatten);
      drawGlow(blueGlow, 0, 0, size * .97, size * .91, .15);
      drawGlow(dustGlow, 0, 0, size * .76, size * .68, .13);
      drawGlow(goldGlow, 0, 0, size * .23, size * .18, .13);
      context.rotate(time * .034 - cameraProgress * flightDistance * .00056);
      context.globalAlpha = .47;
      context.drawImage(spiral, -size, -size, size * 2, size * 2);
      context.restore();
    }

    const diskSize = size * shadowScale * 12;
    drawGlow(goldGlow, -diskSize * .14, -.025 * diskSize, diskSize * .28, diskSize * .21, .38);
    drawGlow(goldGlow, -diskSize * .08, 0, diskSize * .46, diskSize * .14, .28);
    context.drawImage(accretionDisk.texture, -diskSize / 2, -diskSize / 4, diskSize, diskSize / 2);
    context.drawImage(accretionDisk.updateFlow(time), -diskSize / 2, -diskSize / 4, diskSize, diskSize / 2);
    context.restore();
  }

  // Project a twisting column of gas onto a reusable texture. Angular detail
  // stretches along the line of sight, while successive depths turn together.
  function makeTunnelDust() {
    const size = 640;
    const texture = makeTexture(size);
    const paint = texture.getContext("2d");
    const image = paint.createImageData(size, size);
    for (let j = 0; j < size; j++) {
      const y = 2 * (j + .5) / size - 1;
      for (let i = 0; i < size; i++) {
        const x = 2 * (i + .5) / size - 1;
        const r = Math.sqrt(x * x + y * y);
        if (r >= 1) continue;
        const depth = Math.log(.035 + r);
        const angle = Math.atan2(y, x) - .77 * depth + .25 * noise2(3 * x, 3 * y);
        const u = Math.cos(angle), v = Math.sin(angle);
        const veil = clouds(u * 3 + depth, v * 3 - depth);
        const streak = noise2(26 * u + 4 * veil, 26 * v + depth * 2);
        const light = ease(.025, .13, r) * (1 - ease(.38, 1, r))
          * Math.max(0, veil - .28) ** 2 * (.65 + streak);
        const warm = ease(-.42, .85, u - .45 * v);
        const offset = (j * size + i) * 4;
        image.data[offset] = 95 + warm * 160;
        image.data[offset + 1] = 151 + warm * 15;
        image.data[offset + 2] = 255 - warm * 158;
        image.data[offset + 3] = light * 535;
      }
    }
    paint.putImageData(image, 0, 0);
    return texture;
  }

  // Track a point in the upper half of the shadow. As it fills the frame
  // the foreground disk slips below the camera instead of crossing our path.
  function drawFlight(progress) {
    const span = Math.hypot(width, height);
    const steer = ease(0, .33, progress);
    const fall = clamp(progress / .455);
    const startRadius = radius * 1.04 * shadowScale;
    const ring = startRadius * (span * 1.45 / startRadius) ** (fall ** 1.66);
    const roll = -.16 - .34 * ease(.09, .47, progress);
    const focusX = mix(width * (mobile ? .51 : .755) + pointer.x * 14, width * .5, steer);
    const originY = mobile ? (tourTime === null ? mobileCenter : height * .68) : height * .515;
    const focusY = mix(originY + pointer.y * 10, height * .5, steer);
    const offset = .44 * ring * ease(.07, .31, progress);
    const x = focusX - Math.sin(roll) * offset;
    const y = focusY + Math.cos(roll) * offset;

    if (progress < .425) {
      const skyVisible = ring - offset < span * .5;
      if (skyVisible) {
        drawGlow(blueGlow, x, y, radius * 1.45, radius * 1.08, .17);
        drawGlow(dustGlow, width - x * .63, height - y * .84, radius * 1.2, radius * .63, .09);
        drawStars(focusX, focusY, fall);
      }
      drawGalaxy(x, y, ring / shadowScale, roll, mix(.58, 1, steer), skyVisible);
    } else if (progress >= .66) {
      drawDeepSpace();
    }

    if (progress > .215) drawTunnel(progress, focusX, focusY, ring, span);
  }

  function drawTunnel(progress, focusX, focusY, ring, span) {
    const entry = ease(.215, .41, progress);
    const flight = ease(.22, .86, progress);
    const exit = ease(.63, .91, progress);
    const opacity = entry * (1 - ease(.66, 1, progress));
    const bend = ease(.39, .66, progress) * (1 - exit);
    const destination = tourTime === null ? phoneX : width * .5;
    const x = mix(focusX, destination, exit) + Math.sin(flight * fullTurn) * width * .052 * bend;
    const y = focusY + height * (.12 * exit + Math.sin(flight * Math.PI) * .055 * bend);
    const scale = mix(ring * .53, span, ease(.31, .475, progress));

    // A feathered opening expands from within the shadow. Only replace the
    // surrounding sky once the opening covers every corner of the viewport.
    // Scope the aperture fade to this pass. A seek can jump straight
    // to the orbit shot, where the planet needs full opacity.
    context.save();
    context.globalAlpha = opacity;
    if (progress < .425) {
      const aperture = context.createRadialGradient(x, y, 0, x, y, scale);
      aperture.addColorStop(0, "#060b17");
      aperture.addColorStop(.62, "#060b17");
      aperture.addColorStop(1, "#060b1700");
      context.fillStyle = aperture;
    } else {
      context.fillStyle = "#060b17";
    }
    context.fillRect(0, 0, width, height);

    context.save();
    context.translate(x, y);
    context.globalCompositeOperation = "screen";
    const blue = ease(.31, .59, progress);
    drawGlow(blueGlow, 0, 0, scale * .62, scale * .52, opacity * (.26 + .39 * blue));
    drawGlow(goldGlow, 0, 0, scale * .5, scale * .42, opacity * .68 * (1 - blue));
    // Overlap expanding layers so dust travels past the viewer at different depths.
    const travel = flight * 1.85 + time * .028;
    for (let i = 0; i < 3; i++) {
      const depth = wrap(travel * .6 + i / 3, 1);
      const extent = scale * (.13 + 1.1 * depth ** 2);
      context.save();
      context.rotate(1.6 * i - flight * 1.35 - .36 * depth);
      context.globalAlpha = opacity * Math.sin(depth * Math.PI) ** 2 * (1 - .6 * exit);
      context.drawImage(tunnelDust, -extent, -extent, extent * 2, extent * 2);
      context.restore();
    }

    // Project both ends of each streak on the same helix. The near end
    // overtakes the far end as it approaches the camera.
    const speed = ease(.23, .47, progress) * (1 - ease(.54, .88, progress));
    const paths = [new Path2D(), new Path2D(), new Path2D()];
    const count = mobile ? 520 : tunnelStars.length;
    for (let index = 0; index < count; index++) {
      const star = tunnelStars[index];
      const depth = wrap(star.depth - travel, 1);
      const tail = Math.min(1, depth + (.006 + .083 * speed) * (1 - depth) * star.radius);
      const mid = (depth + tail) * .5;
      const distance = scale * .056 * star.radius;
      const headRadius = distance / (.065 + depth * 1.55);
      const tailRadius = distance / (.065 + tail * 1.55);
      const midRadius = distance / (.065 + mid * 1.55);
      const angle = star.angle + depth * 1.94 + flight * 1.5;
      const tailAngle = angle + (tail - depth) * 1.94;
      const midAngle = (angle + tailAngle) * .5;
      const path = paths[index % 3];
      path.moveTo(Math.cos(tailAngle) * tailRadius, Math.sin(tailAngle) * tailRadius);
      path.quadraticCurveTo(Math.cos(midAngle) * midRadius, Math.sin(midAngle) * midRadius,
        Math.cos(angle) * headRadius, Math.sin(angle) * headRadius);
    }
    context.lineCap = "round";
    const colors = ["#74acff", "#e2f3ff", "#ffc284"];
    paths.forEach((path, index) => {
      const trail = context.createRadialGradient(0, 0, 0, 0, 0, scale * .59);
      trail.addColorStop(0, colors[index] + "00");
      trail.addColorStop(.16, colors[index] + "ab");
      trail.addColorStop(1, colors[index] + "00");
      context.globalAlpha = opacity * (index === 2 ? .95 - .49 * blue : .22 + .55 * blue);
      context.lineWidth = (.49 + index * .31) * (mobile ? .79 : 1);
      context.strokeStyle = trail;
      context.stroke(path);
    });
    const core = scale * mix(.068, .3, exit);
    drawGlow(coreGlow, 0, 0, core, core, opacity * .85);
    drawGlow(seaGlow, 0, 0, scale * .38, scale * .4, opacity * exit);
    context.restore();
    context.restore();
  }

  function drawMeteor(clock, period, phase) {
    const elapsed = (clock + phase) % period;
    if (elapsed >= 1.07) return;

    const alternate = Math.floor((clock + phase) / period) % 3;
    const progress = elapsed / 1.07;
    const x = width * (1.05 - progress * .86);
    const y = height * (.12 + alternate * .19 + progress * .30);
    const length = Math.min(154, width * .24);
    const endY = y - length * height * .30 / (width * .86);
    const tail = context.createLinearGradient(x, y, x + length, endY);
    tail.addColorStop(0, "#fff1de");
    tail.addColorStop(.20, "#d9b38d");
    tail.addColorStop(1, "#c49a7700");
    context.globalAlpha = Math.sin(progress * Math.PI) * .83;
    context.strokeStyle = tail;
    context.lineWidth = 1.25;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + length, endY);
    context.stroke();
    drawGlow(coreGlow, x, y, 9, 9, Math.sin(progress * Math.PI) * .84);
  }

  function drawComet(period, phase, direction, startY, drop, size) {
    const progress = wrap(time / period + phase, 1);
    const light = ease(0, .12, progress) * (1 - ease(.86, 1, progress));
    if (!light) return;

    // Sample earlier positions on the same arc so the wake follows the head
    // through speed changes, including when the viewport is tall and narrow.
    function position(t) {
      const travel = .72 * t + .28 * t * t;
      return {
        x: width * (.5 + direction * (travel - .5) * 1.5),
        y: height * (startY + drop * travel + .045 * Math.sin(Math.PI * t))
      };
    }
    const head = position(progress);
    const span = Math.min(.19, 195 / Math.hypot(width * 1.5, height * drop)) * size;
    const end = position(progress - span);
    const pulse = .5 + .3 * Math.sin(time * 3 + phase) + .2 * Math.sin(time * 7);
    context.save();
    const tail = context.createLinearGradient(head.x, head.y, end.x, end.y);
    tail.addColorStop(0, "#e1f6ff");
    tail.addColorStop(.18, "#87dcf5a8");
    tail.addColorStop(1, "#58b3ce00");
    context.strokeStyle = tail;
    context.beginPath();
    context.moveTo(head.x, head.y);
    for (let i = 1; i <= 18; i++) {
      const point = position(progress - span * i / 18);
      context.lineTo(point.x, point.y);
      const spread = i * size * (.45 + .1 * pulse);
      drawGlow(blueGlow, point.x, point.y, spread * 2, spread * 2,
        light * .27 * (1 - i / 18));
    }
    context.globalAlpha = light * (.75 + .23 * pulse);
    context.lineWidth = 1.4 * size;
    context.stroke();

    // Each fleck stays near its release point while the comet pulls ahead.
    for (let i = 0; i < 16; i++) {
      const age = wrap(progress / span + i / 16, 1);
      const point = position(progress - span * age);
      const drift = Math.sin(i * 2.4) * age * 13 * size;
      drawGlow(coreGlow, point.x, point.y + drift, 1.7, 1.7,
        light * .45 * Math.sin(Math.PI * age));
    }
    const radius = size * (13 + 6 * pulse);
    drawGlow(blueGlow, head.x, head.y, radius, radius, light * .72);
    drawGlow(coreGlow, head.x, head.y, 6 * size, 6 * size, light);
    context.restore();
  }

  function paintDeepSpace(pixelRatio) {
    deepSpace.width = canvas.width;
    deepSpace.height = canvas.height;
    spacePaint.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    spacePaint.fillStyle = "#080e1b";
    spacePaint.fillRect(0, 0, width, height);
    drawGlow(blueGlow, width * .81, height * .12, width * .96, height * .69, .30, spacePaint);
    drawGlow(dustGlow, width * .06, height * .82, width * .75, height * .62, .19, spacePaint);

    spacePaint.save();
    spacePaint.globalCompositeOperation = "screen";
    spacePaint.globalAlpha = .26;
    spacePaint.drawImage(dust, -width * .3, height * .05, width * 1.5, height * 1.1);
    spacePaint.restore();
    const count = mobile ? 160 : stars.length;
    for (let index = 0; index < count; index++) {
      const star = stars[index];
      const x = star.x * width;
      const y = star.y * height;
      spacePaint.fillStyle = index % 5 ? "#c4dce8" : "#f1deb7";
      spacePaint.globalAlpha = .18 + star.depth * .52;
      spacePaint.fillRect(x, y, star.size, star.size);
      if (star.size > 1.53) drawGlow(coreGlow, x, y, 4, 4, .40, spacePaint);
    }
  }

  function drawDeepSpace() {
    context.drawImage(deepSpace, 0, 0, width, height);
    drawComet(13, .39, -1, .055, .34, 1);
    drawComet(17, .33, 1, .78, -.31, .68);
    if (!paused) drawMeteor(time, 5.4, .14);
  }

  // Cache the curved night side once. Angular distance from the limb compresses
  // the cloud bands and clusters of city lights as they approach the horizon.
  function* makePlanet() {
    const size = 1024;
    const texture = makeTexture(size);
    const paint = texture.getContext("2d");
    const image = paint.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      if (y % 24 === 0) yield;
      for (let x = 0; x < size; x++) {
        const dx = x / size + .16, dy = 1.27 - y / size;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const depth = 1 - distance;
        if (depth < -.16) continue;
        const i = 4 * (y * size + x);
        const rim = Math.exp(-Math.abs(depth) * 250);
        const halo = Math.exp(-Math.abs(depth) * (depth < 0 ? 32 : 15));
        const weight = 1 - ease(.12, .54, depth);
        const angle = Math.atan2(dx, dy);
        const dawn = Math.exp(-Math.abs(angle - .55) * 3);
        let surface = 0, lights = 0;
        if (depth > 0 && weight > .001) {
          const u = angle * 9, v = Math.acos(distance) * 8;
          const swirl = noise2(u * 1.8, v * 1.8);
          const cloud = clouds(u + swirl, v * 1.4 - swirl);
          const land = clouds(u * 2.2 + 14, v * 2.2);
          const cities = ease(.48, .70, land) * ease(.36, .64, noise2(u * 12, v * 12));
          const grit = noise2(x * 1.91, y * 1.32);
          lights = cities * (.14 + 3.7 * grit ** 6) * weight * (1 - ease(.56, .8, cloud));
          surface = (12 + 104 * ease(.40, .83, cloud) ** 2 + 8 * grit)
            * (dawn + .25) * Math.exp(-depth * 6);
        }
        image.data[i] = 3 + surface * .75 + rim * 151 + halo * 13 + lights * 255;
        image.data[i + 1] = 7 + surface + rim * 169 + halo * 64 + lights * 149;
        image.data[i + 2] = 16 + surface * 1.4 + rim * 114 + halo * 151 + lights * 58;
        image.data[i + 3] = 255 * (depth >= 0 ? 1 : ease(-.16, -.008, depth)) * (1 - ease(.82, 1, y / size));
      }
    }
    paint.putImageData(image, 0, 0);
    return texture;
  }

  // Start the one-time fade after drawing, so texture generation never
  // consumes the animation while the canvas is still empty.
  function fadeInScene(surface) {
    if (paused || motionPreference.matches) return;
    surface.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 1150,
      easing: "cubic-bezier(.32, 0, .24, 1)",
    });
  }

  // Schedule small bands ahead of the first scroll into Experience.
  const terrain = makePlanet();
  function preparePlanet() {
    if (planet || !orbitPaint) return;
    const band = terrain.next();
    if (!band.done) {
      requestAnimationFrame(preparePlanet);
      return;
    }
    planet = band.value;
    drawExperience();
    if (tourTime !== null) draw();
    if (scroll + height > horizonTop && scroll < trackBottom) fadeInScene(horizon);
  }

  let lastOrbit;
  function drawExperience() {
    const w = orbitWidth, h = orbitHeight;
    if (!paused && (scroll + height < horizonTop - 160 || scroll > trackBottom + 100)) return;
    const view = flightDistance ? (scroll + height - horizonTop) / (height + h) : .62;
    const travel = flightDistance ? ease(0, trackHeight, scroll + height * .43 - trackTop) : 1;
    if (lastOrbit !== view) {
      timeline.style.setProperty("--travel", travel);
      spark.style.transform = "translateY(" + (travel * trackHeight) + "px)";
      jobs.forEach((job, i) => {
        const position = trackTop + (i ? trackHeight : 0);
        const entry = flightDistance ? ease(.02, .29, (scroll + height - position) / height) : 1;
        job.style.setProperty("--entry", .35 + entry * .65);
        job.style.setProperty("--lift", (1 - entry) * 22 + "px");
        job.style.setProperty("--highlight", i === 0 || travel > .83 ? "var(--accent)" : "var(--text)");
      });
      lastOrbit = view;
    }
    if (!orbitPaint || !planet) return;
    orbitPaint.clearRect(0, 0, w, h);
    drawPlanet(orbitPaint, w, h, view);
  }

  function drawPlanet(paint, w, h, view) {
    const size = Math.min(w, h * 1.65);
    const drift = ease(.08, .89, view);
    const offset = h * .43 - size * .42 + h * (.1 - drift * .18);
    paint.save();
    paint.translate(0, offset);
    paint.scale(size, size);
    paint.drawImage(planet, 0, 0, 1, 1);
    paint.translate(-.16, 1.27);
    // Sunrise follows the limb. The light source stays tangent to the planet.
    const angle = -.25 * Math.PI - .46 + drift * .36;
    const sx = Math.cos(angle), sy = Math.sin(angle);
    const power = .45 + .55 * ease(.06, .46, view);
    paint.globalCompositeOperation = "lighter";
    drawGlow(blueGlow, sx, sy, .4, .4, power, paint);
    drawGlow(goldGlow, sx, sy, .19, .19, power, paint);
    drawGlow(coreGlow, sx, sy, .074, .074, power, paint);
    paint.save();
    paint.translate(sx, sy);
    paint.rotate(angle + Math.PI / 2);
    drawGlow(goldGlow, 0, 0, .31, .023, power, paint);
    drawGlow(coreGlow, 0, 0, .19, .007, power, paint);
    paint.restore();

    // A single point of light moves ahead of a tapering orbital trail.
    const head = -1.46 + .86 * wrap(time / 23 + drift * .53, 1);
    const fade = ease(-1.46, -1.32, head) * (1 - ease(-.77, -.60, head));
    for (let i = 0; i < 30; i++) {
      paint.beginPath();
      paint.arc(0, 0, 1.093, head - (i + 1) * .009, head - i * .009);
      paint.strokeStyle = "#a3ceff";
      paint.globalAlpha = fade * (1 - i / 30) ** 2;
      paint.lineWidth = .0016;
      paint.stroke();
    }
    drawGlow(coreGlow, Math.cos(head) * 1.093, Math.sin(head) * 1.093, .014, .014, fade, paint);
    paint.restore();
  }

  // The guided cut borrows the same sky. Its clock is seekable and leaves
  // the scroll camera, pointer and the visitor's motion setting intact.
  function drawTour(t) {
    const still = paused || motionPreference.matches;
    const localTime = time;
    if (!still) time += t;
    context.clearRect(0, 0, width, height);
    if (t < 11 && (!still || t < 10)) {
      // Settle the shadow behind “Well…” before the final acceleration.
      const fall = .044 * ease(0, 5.9, t) + .19 * ease(5.8, 7.4, t)
        + .1 * ease(7.3, 8.8, t) + .666 * ease(8.4, 11, t);
      drawFlight(still ? 0 : fall);
    } else {
      drawDeepSpace();
    }
    if (t >= 9.5) {
      const span = Math.max(width, height);
      const light = still ? 0 : ease(9.5, 10, t) * (1 - ease(10, 11.8, t));
      const orbit = still ? .55 : ease(38, 58, t);
      context.save();
      context.globalCompositeOperation = "screen";
      context.translate(width * .5, height * .5);
      context.rotate(still ? 0 : (t - 10) * .009);
      context.globalAlpha = .67 * (still ? 1 : ease(9.5, 11, t));
      context.drawImage(dust, -span, -span, span * 2, span * 2);
      drawGlow(goldGlow, 0, 0, span * .84, height * .58, light * .85);
      drawGlow(coreGlow, 0, 0, span * .7, height * .034, light);
      context.restore();
      if (planet && t >= 38 && (!still || t >= 40)) {
        context.save();
        const rise = still ? 1 : ease(38, 43, t);
        const sink = still ? 0 : ease(54, 60, t);
        // Keep the moving sunrise below the impact figures.
        context.translate(0, height * (1 - rise + .21 * sink + (mobile ? .37 : .22)));
        drawPlanet(context, mobile ? width * 1.42 : width * .78, height, orbit);
        context.restore();
      }
    }
    time = localTime;
  }

  function draw(elapsed = 0) {
    if (tourTime !== null) return drawTour(tourTime);
    const progress = flightDistance ? clamp(scroll / flightDistance) : 0;
    // Ease discrete wheel steps without delaying native scrolling, direct
    // links, or the alignment of the tunnel exit with the phone.
    const delta = progress - cameraProgress;
    if (!elapsed || progress >= .76 || Math.abs(delta) > .37 || Math.abs(delta) < .0002) {
      cameraProgress = progress;
    } else {
      const lag = Math.min(.055, Math.abs(delta) * Math.exp(-elapsed * 19));
      cameraProgress = progress - Math.sign(delta) * lag * (1 - ease(.58, .76, progress));
    }
    drawExperience();
    const reveal = flightDistance ? ease(.50, .72, progress) : 1;
    if (lastReveal !== reveal) {
      work.style.opacity = reveal;
      lastReveal = reveal;
    }
    const introOpacity = 1 - ease(.008, .145, cameraProgress);
    if (introOpacity !== lastIntroOpacity) {
      heroInner.style.pointerEvents = introOpacity < .08 ? "none" : "";
      hero.style.setProperty("--intro-opacity", introOpacity);
      lastIntroOpacity = introOpacity;
    }

    context.clearRect(0, 0, width, height);
    if (settled) drawDeepSpace();
    else drawFlight(cameraProgress);
  }

  function resize() {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    mobile = matchMedia("(max-width: 42rem)").matches && !matchMedia("(max-height: 30rem) and (orientation: landscape)").matches;
    const pixelRatio = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75);
    flightDistance = root.hasAttribute("data-flight") ? hero.offsetHeight - height * .2 : 0;
    radius = mobile ? Math.min(width * 1.08, height * .55) : Math.min(width * .60, height * 1.12, 1360);
    const actions = hero.querySelector(".hero-actions");
    const actionsBottom = actions.getBoundingClientRect().bottom - heroInner.getBoundingClientRect().top;
    mobileCenter = Math.min(height * .81, Math.max(height * .703, actionsBottom + radius * .31));
    const phoneRect = phone.getBoundingClientRect();
    phoneX = phoneRect.left + phoneRect.width / 2;
    trackTop = timeline.getBoundingClientRect().top + window.scrollY;
    trackHeight = jobs[1].offsetTop - jobs[0].offsetTop;
    trackBottom = trackTop + timeline.offsetHeight;
    timeline.style.setProperty("--track-height", trackHeight + "px");
    horizonTop = horizon.getBoundingClientRect().top + window.scrollY;
    orbitWidth = horizon.clientWidth;
    orbitHeight = horizon.clientHeight;
    horizon.width = Math.round(orbitWidth * pixelRatio);
    horizon.height = Math.round(orbitHeight * pixelRatio);
    orbitPaint?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    lastOrbit = null;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    paintDeepSpace(pixelRatio);
    updateScene(true);
  }

  function animate(timestamp) {
    // A slow star field needs fewer redraws than the scroll-driven flight.
    if (settled && timestamp - previousTime < 1000 / 30 - 1) {
      frame = requestAnimationFrame(animate);
      return;
    }
    const elapsed = previousTime ? Math.min(.05, (timestamp - previousTime) / 1000) : 0;
    previousTime = timestamp;
    const easing = 1 - Math.exp(-elapsed * 7);
    time += elapsed;
    pointer.x = mix(pointer.x, target.x, easing);
    pointer.y = mix(pointer.y, target.y, easing);
    draw(elapsed);
    frame = requestAnimationFrame(animate);
  }

  function syncFrame() {
    if (tourTime !== null || paused || document.hidden || preview?.open) {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
    } else if (!frame) {
      frame = requestAnimationFrame(animate);
    }
  }

  function updateScene(force = false) {
    const end = flightDistance || hero.offsetHeight - height * .2;
    const next = scroll >= end;
    if (!force && settled === next) return;
    settled = next;
    draw();
    syncFrame();
  }

  function syncFlightLayout() {
    const oldWorkTop = work.getBoundingClientRect().top + window.scrollY;
    const oldScroll = window.scrollY;
    const hadFlight = root.hasAttribute("data-flight");
    const hasFlight = !paused && !motionPreference.matches;
    root.toggleAttribute("data-flight", hasFlight);

    if (hadFlight !== hasFlight && oldScroll > oldWorkTop - height) {
      const workTop = work.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, workTop + oldScroll - oldWorkTop), behavior: "instant" });
    }
    scroll = window.scrollY;
    resize();
  }

  window.portfolioSky = {
    cue(seconds) {
      const starting = tourTime === null;
      tourTime = seconds;
      if (starting) syncFrame();
      drawTour(seconds);
    },
    release() {
      tourTime = null;
      updateScene(true);
    },
  };

  function setPaused(value) {
    paused = value;
    if (paused) {
      for (const surface of [canvas, horizon]) {
        for (const animation of surface.getAnimations()) animation.cancel();
      }
    }
    button.textContent = paused ? "Play motion" : "Pause motion";
    button.title = button.textContent;
    button.setAttribute("aria-label", button.textContent);
    button.toggleAttribute("data-paused", paused);
    root.toggleAttribute("data-motion-paused", paused);
    syncFlightLayout();
  }

  button.addEventListener("click", () => {
    setPaused(!paused);
  });
  motionPreference.addEventListener("change", (event) => {
    setPaused(event.matches);
  });
  window.addEventListener("scroll", () => {
    scroll = window.scrollY;
    updateScene();
  }, { passive: true });
  window.addEventListener("pointermove", (event) => {
    if (paused || settled || !finePointer.matches) return;
    target.x = event.clientX / width * 2 - 1;
    target.y = event.clientY / height * 2 - 1;
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { target.x = target.y = 0; });
  document.addEventListener("visibilitychange", syncFrame);
  if (preview) new MutationObserver(syncFrame).observe(preview, { attributes: true, attributeFilter: ["open"] });

  new ResizeObserver(resize).observe(document.body);
  window.addEventListener("resize", resize, { passive: true });
  setPaused(paused);
  fadeInScene(canvas);
  button.hidden = false;
  requestAnimationFrame(preparePlanet);
})();
