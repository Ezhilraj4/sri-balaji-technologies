const canvas = document.querySelector("#valve-drawing");
const context = canvas?.getContext("2d");
const tau = Math.PI * 2;

function project([x, y, z]) {
  const yaw = -0.32;
  const sideways = x * Math.cos(yaw) - y * Math.sin(yaw);
  const depth = x * Math.sin(yaw) + y * Math.cos(yaw);
  return [380 + sideways * 1.61, 359 + depth * 0.66 - z * 1.61];
}

function trace(points, opacity = 0.85, closed = false) {
  context.beginPath();
  points.forEach((point, index) => {
    const [x, y] = project(point);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  if (closed) context.closePath();
  context.strokeStyle = "rgba(241, 248, 255, " + opacity + ")";
  context.stroke();
}

function ring(radius, position, axis, count, offset = 0) {
  return Array.from({ length: count }, (_, index) => {
    const angle = tau * index / count + offset;
    const a = radius * Math.cos(angle);
    const b = radius * Math.sin(angle);
    return axis === "x" ? [position, a, b] : [a, b, position];
  });
}

function profile(sections, axis, segments, offset = 0) {
  const rings = sections.map(([position, radius]) => ring(radius, position, axis, segments, offset));
  for (const points of rings) trace(points, 0.8, true);
  for (let index = 0; index < segments; index += 1) {
    trace(rings.map((points) => points[index]), index % 2 ? 0.31 : 0.6);
  }
}

function draw() {
  if (!context) return;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = 760 * pixelRatio;
  canvas.height = 490 * pixelRatio;
  context.scale(pixelRatio, pixelRatio);
  context.lineWidth = 1.2;
  context.lineJoin = "round";

  trace([[-215, 0, 0], [215, 0, 0]], 0.25);
  trace([[0, 0, -76], [0, 0, 213]], 0.25);

  // Valve body, with stepped connectors and mounting flanges.
  profile([[-151, 45], [-142, 45], [-136, 34], [-87, 34], [-64, 51], [-40, 57],
    [40, 57], [64, 51], [87, 34], [136, 34], [142, 45], [151, 45]], "x", 16);
  for (const end of [-151, 151]) {
    trace(ring(30, end, "x", 20), 0.8, true);
    trace(ring(25, end, "x", 20), 0.55, true);
    for (let bolt = 0; bolt < 8; bolt += 1) {
      const angle = tau * bolt / 8;
      const y = Math.cos(angle) * 38;
      const z = Math.sin(angle) * 38;
      trace(ring(3, end, "x", 6).map(([x, a, b]) => [x, a + y, b + z]), 0.85, true);
    }
  }

  // Bonnet, stem and handwheel hub.
  profile([[44, 47], [57, 47], [66, 42], [75, 40], [79, 30], [108, 30],
    [115, 24], [120, 24], [120, 15], [158, 15], [163, 23], [179, 23],
    [184, 18]], "z", 12, Math.PI / 12);

  // The outer and inner rails show the handwheel's depth.
  profile([[164, 111], [168, 119], [178, 119], [183, 111]], "z", 16, Math.PI / 16);
  profile([[165, 96], [174, 94], [182, 96]], "z", 16, Math.PI / 16);
  for (let spoke = 0; spoke < 4; spoke += 1) {
    const angle = tau * spoke / 4 + Math.PI / 8;
    const points = [[22, -0.32], [96, -0.09], [96, 0.09], [22, 0.32]];
    for (const z of [167, 177]) {
      trace(points.map(([radius, offset]) => [
        radius * Math.cos(angle + offset), radius * Math.sin(angle + offset), z,
      ]), 0.92, true);
    }
  }
}

draw();
window.matchMedia("print").addEventListener("change", draw);
