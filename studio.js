import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js";
import { buildModel } from "./machined.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const compact = window.matchMedia("(max-width: 620px)");
const baseline = { x: 0.28, y: -0.68 };
const partDetails = {
  ball: ["Brass ball valve", "The lever turns the internal ball to open or shut off flow."],
  check: ["Non return valve", "A check valve allows flow in one direction and helps prevent reverse flow."],
  cock: ["Brass bib cock", "A wall inlet and angled spout give the bib cock its familiar tap shape."],
  nipple: ["Extension nipple", "A threaded fitting used to extend or join a compatible pipe connection."],
};

function studioEnvironment() {
  const sheet = document.createElement("canvas");
  sheet.width = 256;
  sheet.height = 128;
  const paint = sheet.getContext("2d");
  const backdrop = paint.createLinearGradient(0, 0, 0, 128);
  backdrop.addColorStop(0, "#e4f0ff");
  backdrop.addColorStop(0.25, "#7292c6");
  backdrop.addColorStop(0.53, "#273957");
  backdrop.addColorStop(1, "#17203b");
  paint.fillStyle = backdrop;
  paint.fillRect(0, 0, 256, 128);
  for (const [x, y, width, height, color] of [
    [16, 20, 48, 47, "#fff6df"], [105, 30, 20, 28, "#a8d3ff"], [162, 25, 37, 29, "#ffffff"],
    [224, 53, 22, 20, "#f1d2a8"], [67, 78, 50, 15, "#788cac"],
  ]) {
    paint.fillStyle = color;
    paint.fillRect(x, y, width, height);
  }
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  map.mapping = THREE.EquirectangularReflectionMapping;
  return map;
}

const environment = studioEnvironment();

function createViewer(stage, initialModel, hero = false) {
  const scene = new THREE.Scene();
  scene.environment = environment;
  scene.environmentIntensity = 1.25;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.domElement.setAttribute("aria-hidden", "true");

  scene.add(new THREE.HemisphereLight(0xe6efff, 0x302019, 1.1));
  const keyLight = new THREE.DirectionalLight(0xffe7bb, 3.8);
  keyLight.position.set(-4, 7, 6);
  scene.add(keyLight);
  const edgeLight = new THREE.DirectionalLight(0xffb159, 3.5);
  edgeLight.position.set(4, 5, -5);
  scene.add(edgeLight);

  const root = new THREE.Group();
  scene.add(root);
  const cache = new Map();
  let model;
  let pitch = baseline.x;
  let yaw = baseline.y;
  let turnTimer = 0;
  let frame = 0;
  let visible = true;
  let lost = false;
  let pointer;
  let introShown = false;

  function draw() {
    if (lost || !visible) return;
    root.rotation.set(pitch, yaw, hero ? -0.12 : 0, "ZXY");
    renderer.render(scene, camera);
  }

  function size() {
    if (lost) return;
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.position.set(0, hero ? 1.15 : 1.05, Math.max(hero ? 6.95 : 6.35, 5.15 / camera.aspect));
    camera.lookAt(0, 0.02, 0);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact.matches ? 1.35 : 1.7));
    renderer.setSize(width, height, false);
    draw();
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    turnTimer++;
  }

  function moveTo(nextPitch, nextYaw, duration = 360) {
    stop();
    if (reducedMotion.matches || !visible) {
      pitch = nextPitch;
      yaw = nextYaw;
      draw();
      return;
    }
    const token = turnTimer;
    const startPitch = pitch;
    const startYaw = yaw;
    const startTime = performance.now();
    function step(now) {
      if (token !== turnTimer || !visible || lost) return;
      const elapsed = THREE.MathUtils.clamp((now - startTime) / duration, 0, 1);
      const ease = 1 - (1 - elapsed) ** 3;
      pitch = THREE.MathUtils.lerp(startPitch, nextPitch, ease);
      yaw = THREE.MathUtils.lerp(startYaw, nextYaw, ease);
      draw();
      frame = elapsed < 1 ? requestAnimationFrame(step) : 0;
    }
    frame = requestAnimationFrame(step);
  }

  function show(type, animate = false) {
    if (!cache.has(type)) cache.set(type, buildModel(type));
    if (model) root.remove(model);
    model = cache.get(type);
    root.add(model);
    if (animate && !reducedMotion.matches) {
      pitch = baseline.x + 0.12;
      yaw = baseline.y + 0.55;
    }
    moveTo(baseline.x, baseline.y, 540);
  }

  stage.prepend(renderer.domElement);
  stage.tabIndex = 0;
  stage.setAttribute("aria-label", "Interactive 3D model. Use the arrow keys to rotate or Home to reset.");
  stage.addEventListener("keydown", (event) => {
    const { key } = event;
    if (key === "Home") moveTo(baseline.x, baseline.y);
    else if (key === "ArrowLeft") moveTo(pitch, yaw - 0.38);
    else if (key === "ArrowRight") moveTo(pitch, yaw + 0.38);
    else if (key === "ArrowUp") moveTo(Math.max(-0.78, pitch - 0.24), yaw);
    else if (key === "ArrowDown") moveTo(Math.min(0.78, pitch + 0.24), yaw);
    else return;
    event.preventDefault();
  });

  stage.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest("button")) return;
    stop();
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    stage.setPointerCapture(event.pointerId);
    stage.classList.add("is-dragging");
  });
  stage.addEventListener("pointermove", (event) => {
    if (!pointer || pointer.id !== event.pointerId) return;
    yaw += (event.clientX - pointer.x) * 0.012;
    if (event.pointerType !== "touch") {
      pitch = THREE.MathUtils.clamp(pitch + (event.clientY - pointer.y) * 0.01, -0.78, 0.78);
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    draw();
  });
  stage.addEventListener("lostpointercapture", () => {
    pointer = undefined;
    stage.classList.remove("is-dragging");
  });

  const reset = stage.parentElement.querySelector("[data-reset-view]");
  reset.addEventListener("click", () => moveTo(baseline.x, baseline.y));
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    stop();
    stage.parentElement.classList.remove("webgl-ready");
  });
  renderer.domElement.addEventListener("webglcontextrestored", () => {
    lost = false;
    size();
    stage.parentElement.classList.add("webgl-ready");
  });

  show(initialModel);
  if (hero) {
    const toggle = document.querySelector("#explode");
    let separation = 0;
    let transition;
    function setAssembly(open) {
      cancelAnimationFrame(transition);
      toggle.setAttribute("aria-pressed", String(open));
      toggle.textContent = open ? "Assemble" : "Explode view";
      const from = separation;
      const start = performance.now();
      function update(time) {
        const t = reducedMotion.matches ? 1 : THREE.MathUtils.clamp((time - start) / 720, 0, 1);
        separation = THREE.MathUtils.lerp(from, Number(open), t * t * (3 - 2 * t));
        model.children[0].userData.separate(separation);
        root.scale.setScalar(1 - 0.29 * separation);
        root.position.y = -0.19 * separation;
        draw();
        if (t < 1) transition = requestAnimationFrame(update);
      }
      update(start);
    }
    toggle.addEventListener("click", () => setAssembly(toggle.getAttribute("aria-pressed") !== "true"));
    reset.addEventListener("click", () => setAssembly(false));
  }
  size();
  stage.parentElement.classList.add("webgl-ready");
  new ResizeObserver(size).observe(stage);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) {
        stop();
        return;
      }
      if (hero && !introShown && !reducedMotion.matches && !pointer) {
        introShown = true;
        yaw = baseline.y + 0.68;
        moveTo(baseline.x, baseline.y, 1250);
      } else draw();
    }, { threshold: 0.01 }).observe(stage);
  }

  return { show };
}

let activeViewer;
function initExplorer() {
  if (activeViewer) return;
  const stage = document.querySelector("#parts-stage");
  const viewer = createViewer(stage, "ball");
  activeViewer = viewer;
  const buttons = document.querySelectorAll("[data-view-model]");
  const title = document.querySelector("#model-title");
  const details = document.querySelector("#model-details");
  for (const button of buttons) {
    button.disabled = false;
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      const type = button.dataset.viewModel;
      for (const option of buttons) option.setAttribute("aria-pressed", String(option === button));
      [title.textContent, details.textContent] = partDetails[type];
      viewer.show(type, true);
    });
  }
}

function safely(start) {
  try { start(); } catch { /* The illustration and catalogue remain available. */ }
}

safely(() => createViewer(document.querySelector("#assembly-stage"), "assembly", true));
const explorer = document.querySelector("#parts-viewer");
if ("IntersectionObserver" in window) {
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    safely(initExplorer);
  }, { rootMargin: "220px" }).observe(explorer);
} else safely(initExplorer);

for (const link of document.querySelectorAll("[data-inspect]")) {
  link.addEventListener("click", () => {
    safely(initExplorer);
    document.querySelector('[data-view-model="' + link.dataset.inspect + '"]').click();
  });
}
