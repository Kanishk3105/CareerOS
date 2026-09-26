import { hash } from "./orbitLayout";

export type MatchLevel = "STRONG_MATCH" | "MODERATE_MATCH" | "WEAK_MATCH" | null;

export interface UniverseInput {
  id: string;
  label: string;
  match: MatchLevel;
}

export interface UniverseStar {
  id: string;
  label: string;
  match: MatchLevel;
  x: number;
  y: number;
  z: number;
  size: number;
}

/**
 * Real postings as stars on a three-armed spiral. Position is a stable
 * hash of the posting id (the same job always sits in the same place);
 * matched jobs are drawn larger so your known fits stand out.
 */
export function layoutUniverse(jobs: UniverseInput[]): UniverseStar[] {
  return jobs.map((job) => {
    const h = hash(job.id);
    const arm = h % 3;
    const t = ((h >>> 3) % 1000) / 1000;
    const radius = 1.4 + t * 5.4;
    const angle = arm * ((Math.PI * 2) / 3) + radius * 0.55 + ((((h >>> 13) % 100) / 100) - 0.5) * 0.5;
    return {
      id: job.id,
      label: job.label,
      match: job.match,
      x: Math.cos(angle) * radius,
      y: ((((h >>> 20) % 100) / 100) - 0.5) * 0.6,
      z: Math.sin(angle) * radius,
      size: job.match === "STRONG_MATCH" ? 0.2 : job.match ? 0.16 : 0.12,
    };
  });
}

export const MATCH_COLOR: Record<Exclude<MatchLevel, null>, string> = {
  STRONG_MATCH: "#c8ff2e",
  MODERATE_MATCH: "#8aa8ff",
  WEAK_MATCH: "#ff6a4d",
};
