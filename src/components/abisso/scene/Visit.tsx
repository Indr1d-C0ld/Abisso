import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Boat } from "@/data/types";
import { planOf, walkAt } from "@/render/interior/plan";
import { usePlayer } from "@/render/player";
import { INSIDE, TOWER, useVisit } from "@/render/visit";
import { realToDisplay, type Timeline } from "@/sim/timeline";

const FOV = 72;
const SPEED = 1.5;
const TURN = 1.7;
const KEYS: Record<string, [forward: number, turn: number]> = {
  w: [1, 0],
  arrowup: [1, 0],
  s: [-1, 0],
  arrowdown: [-1, 0],
  a: [0, 1],
  d: [0, -1],
};

/**
 * Camera della visita: si cammina lungo la corsia dei locali e si gira la testa trascinando.
 * La testa resta dritta rispetto all'orizzonte: se il battello si inclina, si vede inclinare
 * il pavimento.
 */
export default function Visit({ boat, timeline }: { boat: Boat; timeline: Timeline }) {
  const { camera, gl, scene } = useThree();
  const plan = useMemo(() => planOf(boat), [boat]);
  const me = useRef({ x: 0, z: 0, tower: false, yaw: 0, pitch: -0.04, up: 0, step: 0, to: null as { x: number; tower: boolean; yaw: number } | null, k: 1 });
  const held = useRef(new Set<string>());
  const goal = useVisit((s) => s.goal);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const was = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov, near: cam.near };
    cam.fov = FOV;
    cam.near = 0.035;
    cam.updateProjectionMatrix();
    usePlayer.getState().setGuided(false);
    const control = plan.rooms.find((r) => r.kind === "centrale")!;
    const m = me.current;
    m.x = control.x0 + 1.1;
    m.tower = false;
    m.yaw = 0.12;
    m.pitch = -0.06;
    m.to = null;
    if (INSIDE) {
      m.x = INSIDE[0];
      m.yaw = (INSIDE[1] * Math.PI) / 180;
      m.pitch = (INSIDE[2] * Math.PI) / 180;
      m.tower = INSIDE[3] === 1;
    }
    return () => {
      cam.position.copy(was.p);
      cam.quaternion.copy(was.q);
      cam.fov = was.fov;
      cam.near = was.near;
      cam.updateProjectionMatrix();
      useVisit.getState().setRoom(null);
    };
  }, [camera, plan]);

  useEffect(() => {
    if (!goal) return;
    const m = me.current;
    if (goal.id === TOWER) {
      m.to = { x: plan.tower.hatchX + 0.45, tower: true, yaw: Math.PI };
      m.k = 0;
      return;
    }
    const r = plan.rooms.find((q) => q.id === goal.id);
    if (!r) return;
    // Si entra dal lato da cui si arriva, guardando il locale per il lungo.
    const from = m.tower ? plan.tower.hatchX : m.x;
    const fore = from < (r.x0 + r.x1) / 2;
    const pts = r.walk;
    const a = pts[0][0] + 0.75, b = pts[pts.length - 1][0] - 0.75;
    m.to = { x: fore ? a : b, tower: false, yaw: fore ? 0 : Math.PI };
    m.k = 0;
  }, [goal, plan]);

  useEffect(() => {
    const el = gl.domElement;
    let last: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!last) return;
      const k = (FOV * Math.PI) / 180 / el.clientHeight;
      const m = me.current;
      m.yaw += (e.clientX - last.x) * k;
      m.pitch = THREE.MathUtils.clamp(m.pitch + (e.clientY - last.y) * k, -1.35, 1.35);
      last = { x: e.clientX, y: e.clientY };
    };
    const up = () => (last = null);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      me.current.step -= THREE.MathUtils.clamp(e.deltaY, -120, 120) * 0.004;
    };
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && Boolean(e.target.closest("input, select, textarea, dialog"));
    const press = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!KEYS[k] || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      held.current.add(k);
      e.preventDefault();
    };
    const release = (e: KeyboardEvent) => held.current.delete(e.key.toLowerCase());
    const blur = () => held.current.clear();
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", blur);
    const cursor = el.style.cursor;
    el.style.cursor = "grab";
    const keys = held.current;
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", blur);
      el.style.cursor = cursor;
      keys.clear();
    };
  }, [gl]);

  const shocks = useMemo(
    () =>
      timeline.tracks
        .filter((t) => t.yield !== "none")
        .map((t) => ({ at: realToDisplay(timeline, t.tShock ?? t.tEnd), k: Math.min(1, 7 / Math.max(5, t.slantPh)) })),
    [timeline],
  );
  const calm = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches, []);
  const p = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const m = me.current;
    let f = 0, turn = 0;
    for (const k of held.current) {
      f += KEYS[k][0];
      turn += KEYS[k][1];
    }
    m.yaw += turn * TURN * dt;
    if (m.to) {
      // Spostamento breve: si cammina svelti; uno lungo passa in dissolvenza di posizione.
      m.k = Math.min(1, m.k + dt / 0.9);
      const e = m.k * m.k * (3 - 2 * m.k);
      if (m.tower !== m.to.tower || Math.abs(m.to.x - m.x) > 3) {
        m.x = m.to.x;
        m.tower = m.to.tower;
        m.yaw = m.to.yaw;
        m.pitch = m.to.tower ? -0.12 : -0.06;
        m.to = null;
      } else {
        m.x += (m.to.x - m.x) * e;
        const d = Math.atan2(Math.sin(m.to.yaw - m.yaw), Math.cos(m.to.yaw - m.yaw));
        m.yaw += d * e;
        if (m.k >= 1) m.to = null;
      }
      if (f || turn) m.to = null;
    }
    const wheel = m.step * Math.min(1, dt * 9);
    m.step -= wheel;
    const dir = Math.cos(m.yaw);
    const go = (THREE.MathUtils.clamp(f, -1, 1) * SPEED * dt + wheel) * (Math.abs(dir) > 0.25 ? Math.sign(dir) : 0);
    let eye: number;
    if (m.tower) {
      const t = plan.tower;
      m.x = THREE.MathUtils.clamp(m.x + go, t.x0 + 0.45, t.x1 - 0.35);
      m.z += (0.3 - m.z) * Math.min(1, dt * 8);
      eye = t.floor + Math.min(1.5, t.roof - t.floor - 0.2);
    } else {
      const lane = plan.rooms.flatMap((r) => r.walk);
      m.x = THREE.MathUtils.clamp(m.x + go, lane[0][0], lane[lane.length - 1][0]);
      const w = walkAt(plan, m.x);
      m.z = w.z;
      eye = w.eye;
    }
    if (go !== 0) m.up += Math.abs(go);
    const bob = calm ? 0 : 0.012 * Math.sin((m.up / 0.72) * Math.PI);
    const t = usePlayer.getState().t;
    let shake = 0;
    if (!calm) for (const s of shocks) if (t >= s.at) shake = Math.max(shake, s.k * Math.exp(-(t - s.at) / 0.4));
    const time = performance.now() / 1000;
    p.set(m.x, eye + bob + shake * 0.05 * Math.sin(time * 71), m.z + shake * 0.04 * Math.sin(time * 57 + 1));
    const pose = scene.getObjectByName("battello");
    if (pose) pose.localToWorld(p);
    camera.position.copy(p);
    camera.rotation.set(0, 0, 0);
    camera.rotation.order = "YXZ";
    // yaw 0 guarda a prora (+X); la camera di three guarda lungo −Z.
    camera.rotation.y = m.yaw - Math.PI / 2;
    camera.rotation.x = m.pitch + shake * 0.02 * Math.sin(time * 63);
    camera.rotation.z = shake * 0.02 * Math.sin(time * 49);
    camera.updateMatrixWorld();
    useVisit.getState().setRoom(m.tower ? TOWER : (plan.rooms.find((r) => m.x <= r.x1) ?? plan.rooms[plan.rooms.length - 1]).id);
  }, -0.6);
  return null;
}
