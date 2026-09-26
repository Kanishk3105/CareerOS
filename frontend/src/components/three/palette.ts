import type { ApplicationStatus } from "../../types/api";

/** Scene colours — the same tokens as the CSS design system (DESIGN.md §2). */
export const SCENE = {
  ink: "#0a0b0f",
  paper: "#eeeae2",
  mute: "#8d909b",
  signal: "#c8ff2e",
  orbit: "#8aa8ff",
  flare: "#ff6a4d",
  ok: "#7be0a7",
};

export function bodyColor(status: ApplicationStatus, overdue: boolean): string {
  if (overdue) return SCENE.flare;
  switch (status) {
    case "INTERVIEWING":
    case "OFFER":
      return SCENE.signal;
    case "ACCEPTED":
      return SCENE.ok;
    case "APPLIED":
    case "SCREENING":
      return SCENE.orbit;
    case "REJECTED":
    case "WITHDRAWN":
      return "#4c4f5a";
    default:
      return SCENE.paper;
  }
}
