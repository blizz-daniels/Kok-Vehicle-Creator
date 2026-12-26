import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { buildBoat, boatData, vessels, pilot } from "./marine";
export function boatyard() {
  const el = document.createElement("dialog");
  el.id = "yard";
  el.innerHTML = `<style>
 #yard{background:#10181e;color:#f0f5f7;border:1px solid #41535a;border-radius:16px;padding:0;width:min(960px,96vw);max-height:95dvh;overflow:auto;font:14px system-ui}#yard::backdrop{background:#000a}
 #yard header,#yard footer,#yard section{display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:15px}
 #yard header{justify-content:space-between;font-size:20px}#yard canvas{width:100%;height:42dvh;display:block;touch-action:none}
 #yard button,#yard input,#yard select{cursor:pointer;padding:7px;background:#22343c;border:1px solid #43616c;border-radius:6px;color:white;height:38px;max-width:100%}
 #yard input[type=number]{width:83px}#yard label{display:grid;gap:4px;color:#bfd4dd;font-size:12px}
 #yard footer button:last-of-type{background:#fbbc63;color:#10181e;font-weight:bold}
 </style><header><b>KoK · Boatyard</b><button id="leaveYard">Close</button></header>
 <canvas aria-label="Vessel preview"></canvas>
 <section><label>Hull<select id="hull">${vessels.map((v, i) => '<option value="' + i + '">' + v.name + "</option>").join("")}</select></label>
 <label>Length (m)<input type="number" id="length" step=".1"></label><label>Beam (m)<input type="number" id="beam" step=".01"></label>
 <label>Hull paint<input type="color" id="paint"></label><label>Stripe<input type="color" id="trim"></label>
 <label>Throttle<input id="throttle" type="range" min="-32" max="100" value="0"></label>
 <label>Rudder<input id="helm" type="range" min="-100" max="100" value="0"></label>
 </section><footer><output></output><button id="resetYard">Reset</button><button id="recipeYard">Save recipe</button><button id="meshYard">Export GLB</button></footer>`;
  document.body.appendChild(el);
  el.showModal();
  const get = (id: string) => el.querySelector<HTMLInputElement>("#" + id)!;
  const canvas = el.querySelector("canvas")!,
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(42, 1, 0.03, 1800);
  const r = new T.WebGLRenderer({ canvas, antialias: true });
  r.setPixelRatio(Math.min(1.75, devicePixelRatio));
  const orbit = new OrbitControls(cam, canvas);
  scene.background = new T.Color(0x1d343e);
  const light = new T.DirectionalLight(0xffe6c0, 2.4);
  light.position.set(-7, 13, 5);
  const grid = new T.GridHelper(900, 300, 0x4c8585, 0x336068);
  scene.add(grid, light, new T.HemisphereLight(0xe7f7ff, 0xa8c6ce, 1.85));
  let ship: T.Group | undefined,
    v = { ...vessels[0]! },
    last = performance.now();
  const motion = { x: 0, z: 0, yaw: 0, speed: 0 };
  function clear() {
    ship?.removeFromParent();
    ship?.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.geometry.dispose();
        m.material.dispose();
      }
    });
  }
  function rebuild() {
    clear();
    ship = buildBoat(v);
    scene.add(ship);
  }
  function reset() {
    v = { ...vessels[Number(get("hull").value)]! };
    Object.assign(motion, { speed: 0, yaw: 0, x: 0, z: 0 });
    get("throttle").value = get("helm").value = "0";
    for (const k of ["length", "beam", "paint", "trim"] as const) {
      const input = get(k);
      input.value = String(v[k]);
      if (k === "length" || k === "beam") {
        input.min = (v[k] * 0.85).toFixed(2);
        input.max = (v[k] * 1.15).toFixed(2);
      }
    }
    const l = v.length;
    grid.scale.setScalar(l / 10);
    const scale =
      Math.max(1, canvas.clientHeight / Math.max(1, canvas.clientWidth)) *
      (v.id === "cutter" ? 1.42 : 1);
    cam.position.set(-l * 1.08 * scale, l * 0.64 * scale, l * 1.03 * scale);
    orbit.target.set(
      0,
      v.id === "cutter" || v.id === "marina" ? 3 : l * 0.082,
      0,
    );
    orbit.update();
    rebuild();
  }
  get("hull").onchange = reset;
  get("resetYard").onclick = reset;
  get("leaveYard").onclick = () => el.close();
  el.onkeydown = (e) => e.stopPropagation();
  for (const k of ["paint", "trim"] as const)
    get(k).oninput = () => {
      v[k] = get(k).value;
      rebuild();
    };
  for (const k of ["length", "beam"] as const)
    get(k).onchange = () => {
      const el = get(k);
      v[k] = T.MathUtils.clamp(
        Number(el.value) || v[k],
        Number(el.min),
        Number(el.max),
      );
      el.value = String(v[k]);
      rebuild();
    };
  function save(b: Blob, s: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = v.id + s;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  get("recipeYard").onclick = () =>
    save(
      new Blob([JSON.stringify(boatData(v), null, 2)], {
        type: "application/json",
      }),
      ".marine.json",
    );
  get("meshYard").onclick = async () => {
    const mesh = buildBoat(v);
    try {
      const glb = (await new GLTFExporter().parseAsync(mesh, {
        binary: true,
      })) as ArrayBuffer;
      save(new Blob([glb], { type: "model/gltf-binary" }), ".glb");
    } finally {
      mesh.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
    }
  };
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    r.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  });
  resize.observe(canvas);
  reset();
  r.setAnimationLoop((now) => {
    const dt = Math.min((now - last) * 0.001, 0.06);
    last = now;
    const turn = +get("helm").value / 100;
    pilot(v, motion, +get("throttle").value / 100, turn, dt);
    const f = v.length * 0.3;
    grid.position.set(-motion.x % f, 0, -motion.z % f);
    ship!.rotation.set(
      0.014 * Math.sin(now * 0.0015),
      motion.yaw,
      0.025 * Math.sin(now * 0.002) - (0.075 * turn * motion.speed) / v.knots,
      "YXZ",
    );
    ship!.getObjectByName("rudder")!.rotation.y = -turn * 0.6;
    el.querySelector("output")!.value =
      (motion.speed / 0.514444).toFixed(1) + " knots · " + v.draft + " m draft";
    r.render(scene, cam);
  });
  el.onclose = () => {
    resize.disconnect();
    r.setAnimationLoop(null);
    orbit.dispose();
    clear();
    grid.dispose();
    r.dispose();
    el.remove();
  };
}
