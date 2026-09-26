import type { ApplicationPriority, ApplicationStatus } from "../../types/api";

/**
 * Maps real applications to positions in the pipeline orbit. Pure and
 * deterministic so the WebGL scene, the SVG fallback, and tests all
 * agree on where every application sits.
 *
 * Meaning of position:
 * - ring = pipeline stage; inner rings are closer to an offer
 * - size = priority
 * - angle = stable per application (hash of id), spread within its ring
 * - ended applications (rejected/withdrawn) drift outside as faint debris
 */

export interface OrbitInput {
  id: string;
  status: ApplicationStatus;
  priority: ApplicationPriority;
  label: string;
}

export interface OrbitBody {
  id: string;
  label: string;
  status: ApplicationStatus;
  ring: number;
  x: number;
  y: number;
  z: number;
  size: number;
  angle: number;
  overdue: boolean;
  faded: boolean;
}

export const RING_FOR_STATUS: Partial<Record<ApplicationStatus, number>> = {
  ACCEPTED: 0.9,
  OFFER: 1.7,
  INTERVIEWING: 2.6,
  SCREENING: 3.5,
  APPLIED: 4.4,
  DRAFT: 5.3,
  PLANNED: 5.3,
  REJECTED: 6.4,
  WITHDRAWN: 6.4,
};

/** Rings drawn in the scene, outermost first, with a human label. */
export const ORBIT_RINGS: Array<{ radius: number; label: string }> = [
  { radius: 5.3, label: "Planned" },
  { radius: 4.4, label: "Applied" },
  { radius: 3.5, label: "Screening" },
  { radius: 2.6, label: "Interviewing" },
  { radius: 1.7, label: "Offer" },
];

const SIZE_FOR_PRIORITY: Record<ApplicationPriority, number> = {
  LOW: 0.1,
  MEDIUM: 0.13,
  HIGH: 0.17,
  URGENT: 0.21,
};

/** FNV-1a — cheap, stable string hash. */
export function hash(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function layoutOrbit(apps: OrbitInput[], overdueIds: ReadonlySet<string> = new Set()): OrbitBody[] {
  const byRing = new Map<number, OrbitInput[]>();
  for (const app of apps) {
    const ring = RING_FOR_STATUS[app.status];
    if (ring === undefined) continue; // archived: outside the active picture
    const list = byRing.get(ring) ?? [];
    list.push(app);
    byRing.set(ring, list);
  }

  const bodies: OrbitBody[] = [];
  for (const [ring, members] of byRing) {
    // Sort by hash so order (and therefore angle) doesn't depend on API order.
    const sorted = [...members].sort((a, b) => hash(a.id) - hash(b.id) || a.id.localeCompare(b.id));
    const ringOffset = ((hash(`ring:${ring}`) % 360) * Math.PI) / 180;
    sorted.forEach((app, i) => {
      const jitter = (((hash(app.id) % 1000) / 1000 - 0.5) * Math.PI) / Math.max(sorted.length, 3);
      const angle = ringOffset + (i / sorted.length) * Math.PI * 2 + jitter;
      const faded = app.status === "REJECTED" || app.status === "WITHDRAWN";
      bodies.push({
        id: app.id,
        label: app.label,
        status: app.status,
        ring,
        x: Math.cos(angle) * ring,
        y: ((hash(`${app.id}:y`) % 100) / 100 - 0.5) * 0.35,
        z: Math.sin(angle) * ring,
        size: faded ? SIZE_FOR_PRIORITY[app.priority] * 0.75 : SIZE_FOR_PRIORITY[app.priority],
        angle,
        overdue: overdueIds.has(app.id),
        faded,
      });
    });
  }
  return bodies.sort((a, b) => a.id.localeCompare(b.id));
}
