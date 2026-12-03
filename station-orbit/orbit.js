import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const status = document.querySelector("#status");
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;
renderer.domElement.setAttribute("aria-label", "Orbit the station by dragging");
document.querySelector("main").append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#050913");
const camera = new THREE.PerspectiveCamera(42, 1, 1, 8000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.autoRotateSpeed = .47;
controls.minDistance = 135;
controls.maxDistance = 930;
function reset() {
  controls.enableDamping = false;
  controls.update();
  camera.position.set(-282, 174, 294).multiplyScalar(innerWidth < innerHeight ? 1.23 : 1);
  controls.target.set(0, 0, 0);
  controls.update();
  controls.enableDamping = true;
}
function resize() {
  const width = innerWidth, height = innerHeight;
  camera.aspect = width / height;
  camera.fov = width < height ? 52 : 42;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}
reset();
resize();
addEventListener("resize", resize);
document.querySelector("#reset").addEventListener("click", reset);
document.querySelector("#spin").addEventListener("click", ({ currentTarget }) => {
  controls.autoRotate = !controls.autoRotate;
  currentTarget.setAttribute("aria-pressed", String(controls.autoRotate));
  currentTarget.textContent = controls.autoRotate ? "Pause orbit" : "Auto-orbit";
});

const sunDirection = new THREE.Vector3(-.75, .62, -.30).normalize();
const sunlight = new THREE.DirectionalLight(0xffe0bc, 3.8);
sunlight.position.copy(sunDirection).multiplyScalar(800);
scene.add(sunlight, new THREE.HemisphereLight(0xaad4ff, 0x141c3e, 1.16));
const fill = new THREE.DirectionalLight(0x729cd8, 1.6);
fill.position.set(75, 120, 350);
scene.add(fill);

let seed = 731;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const stars = [], starColors = [];
for (let i = 0; i < 3400; i++) {
  const height = random() * 2 - 1, angle = random() * Math.PI * 2;
  const radial = Math.sqrt(1 - height * height);
  stars.push(3200 * radial * Math.cos(angle), 3200 * height, 3200 * radial * Math.sin(angle));
  const value = .18 + Math.pow(random(), 3) * .81;
  starColors.push(value * .85, value * .92, value);
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute("position", new THREE.Float32BufferAttribute(stars, 3));
starGeometry.setAttribute("color", new THREE.Float32BufferAttribute(starColors, 3));
scene.add(new THREE.Points(starGeometry,
  new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, toneMapped: false })));

const sun = new THREE.Mesh(new THREE.SphereGeometry(42, 24, 16), new THREE.MeshBasicMaterial({color:0xffe5ac}));
sun.position.copy(sunDirection).multiplyScalar(2400);
scene.add(sun);

const planetMaterial = new THREE.ShaderMaterial({
  uniforms: { sunDirection: { value: sunDirection } },
  vertexShader: `
    varying vec3 location;
    varying vec3 worldNormal;
    varying vec3 worldPoint;
    void main() {
      location = normalize(position);
      worldNormal = normalize(mat3(modelMatrix) * normal);
      worldPoint = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 sunDirection;
    varying vec3 location;
    varying vec3 worldNormal;
    varying vec3 worldPoint;
    float field(vec3 p) {
      return sin(p.x*4.1 + sin(p.z*3.2)) * cos(p.y*6.1 + sin(p.x*2.7));
    }
    void main() {
      vec3 n = normalize(worldNormal);
      float bands = sin(location.y*39.0 + 1.7*field(location*3.0) + .22*field(location*10.0));
      float texture = .6*field(location*4.0) + .28*field(location*10.0) + .12*field(location*24.0);
      vec3 base = mix(vec3(.046,.103,.18),vec3(.23,.45,.54),smoothstep(-.8,.86,bands+texture));
      float sunlight = max(0.0,dot(n,sunDirection));
      float rim = pow(1.0 - max(0.0,dot(n,normalize(cameraPosition-worldPoint))), 3.2);
      vec3 lit = base * (.10 + .94*sunlight) + vec3(.09,.28,.53)*rim*(.15+.85*sunlight);
      gl_FragColor = vec4(lit,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
});
const planet = new THREE.Mesh(new THREE.SphereGeometry(360, 72, 48), planetMaterial);
planet.position.set(660,-330,-880);
scene.add(planet);

try {
  const { scene: station } = await new GLTFLoader().loadAsync("./station.glb");
  scene.add(station);
  status.hidden = true;
  document.documentElement.dataset.ready = "true";
} catch (error) {
  status.textContent = "The station could not load. Reload to try again.";
  console.error(error);
}
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});


