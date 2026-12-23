import { boatById } from "@/data/boats";
import { bakeLight, type LightVolume } from "@/render/interior/light";
import type { Geometry, V3 } from "@/render/interior/mesher";
import { planOf, type InteriorPlan } from "@/render/interior/plan";
import { buildRoom } from "@/render/interior/rooms";

export type RoomData = { index: number; id: string; geometry: Geometry; light: LightVolume; triangles: number; lamps: number };

/** Un locale finito: geometria e luce. Gira nel worker, o direttamente nelle prove. */
export function makeRoom(boatId: string, index: number, plan: InteriorPlan = planOf(boatById(boatId))): RoomData {
  const r = plan.rooms[index];
  const kit = buildRoom(plan, index);
  const geometry = kit.build();
  const t = plan.tower;
  const tower = r.kind === "centrale";
  const inside = (x: number, y: number, z: number) => {
    if (Math.hypot(y, z) < plan.rim(x, Math.atan2(z, y)) - 0.01) return true;
    if (!tower) return false;
    const u = (x - (t.x0 + t.x1) / 2) / ((t.x1 - t.x0) / 2);
    return y > 0 && y < t.roof + 0.1 && u * u + (z / t.half) ** 2 < 0.96;
  };
  const R = Math.max(plan.R(r.x0), plan.R((r.x0 + r.x1) / 2), plan.R(r.x1));
  // Sezioni più larghe, più luce per lampada: a bordo erano anche di più.
  const lamps = kit.lamps.map((l) => ({ ...l, power: l.power * Math.max(1, (R / 2.3) ** 2) }));
  const down = Math.max(R, plan.rim((r.x0 + r.x1) / 2, Math.PI));
  const pad = 0.75;
  const min: V3 = [r.x0 - pad, -down, -R];
  const max: V3 = [r.x1 + pad, tower ? t.roof + 0.3 : R, R];
  return { index, id: r.id, geometry, light: bakeLight(geometry, lamps, inside, { min, max }), triangles: kit.triangles, lamps: kit.lamps.length };
}
