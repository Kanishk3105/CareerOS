import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import type { JobApplication } from "../../types/api";
import { useIsSmallScreen, useLive3D } from "../../hooks/usePreferences";
import { STATUS_COLOR, STATUS_LABEL } from "../../utils/format";
import { StatusBadge } from "../ui/StatusBadge";
import { layoutOrbit, ORBIT_RINGS, OrbitBody } from "./orbitLayout";
import { bodyColor } from "./palette";
import "./orbit.css";

const PipelineOrbitScene = lazy(() => import("./PipelineOrbitScene"));

/** Static, dependency-free rendering of the same layout (no WebGL, reduced motion, or while loading). */
export function OrbitSvg({ bodies, onSelect }: { bodies: OrbitBody[]; onSelect?: (id: string) => void }) {
  const scale = 34;
  return (
    <svg className="orbit-svg" viewBox="-240 -170 480 340" aria-hidden="true">
      <g transform="scale(1 0.62)">
        {ORBIT_RINGS.map((r, i) => (
          <circle key={r.radius} r={r.radius * scale} fill="none" stroke="var(--paper)" strokeOpacity={0.1 + i * 0.035} />
        ))}
        <circle r={11} fill="var(--paper)" />
        <circle r={22} fill="var(--paper)" opacity={0.08} />
        {bodies.map((b) => (
          <circle
            key={b.id}
            cx={b.x * scale}
            cy={b.z * scale}
            r={Math.max(3.5, b.size * scale * 0.9)}
            fill={bodyColor(b.status, b.overdue)}
            opacity={b.faded ? 0.5 : 1}
            onClick={onSelect ? () => onSelect(b.id) : undefined}
            style={onSelect ? { cursor: "pointer" } : undefined}
          />
        ))}
      </g>
    </svg>
  );
}

/**
 * Dashboard pipeline orbit (DESIGN.md §4). The 3D scene is an
 * enhancement: the stage legend beside it is the accessible, keyboard
 * reachable equivalent and links into the filtered application list.
 */
export function PipelineOrbit({ applications, overdueIds }: { applications: JobApplication[]; overdueIds: ReadonlySet<string> }) {
  const navigate = useNavigate();
  const live = useLive3D();
  const compact = useIsSmallScreen();
  const [hovered, setHovered] = useState<OrbitBody | null>(null);

  const bodies = useMemo(
    () =>
      layoutOrbit(
        applications.map((a) => ({
          id: a.id,
          status: a.status,
          priority: a.priority,
          label: [a.companyName, a.jobTitle].filter(Boolean).join(" — ") || "Untitled application",
        })),
        overdueIds
      ),
    [applications, overdueIds]
  );

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const a of applications) c.set(a.status, (c.get(a.status) ?? 0) + 1);
    return c;
  }, [applications]);

  const stages = ["PLANNED", "APPLIED", "SCREENING", "INTERVIEWING", "OFFER"] as const;
  const select = (id: string) => navigate(`/app/applications/${id}`, { viewTransition: true });

  return (
    <div className="orbit">
      <div className="orbit__stage" role="img" aria-label={`Pipeline orbit showing ${bodies.length} applications by stage. Stage counts are listed alongside.`}>
        {live ? (
          <Suspense fallback={<OrbitSvg bodies={bodies} />}>
            <div className="orbit__canvas">
              <PipelineOrbitScene bodies={bodies} onHover={setHovered} onSelect={select} compact={compact} />
            </div>
          </Suspense>
        ) : (
          <OrbitSvg bodies={bodies} onSelect={select} />
        )}
        <div className="orbit__readout" aria-hidden="true">
          {hovered ? (
            <>
              <span className="label">{hovered.overdue ? "Overdue deadline" : "Selected"}</span>
              <span className="orbit__readout-title">{hovered.label}</span>
              <StatusBadge status={hovered.status} />
            </>
          ) : (
            <>
              <span className="label orbit__hint--pointer">Point at a body to identify it · click to open</span>
              <span className="label orbit__hint--touch">Tap a body to open it</span>
            </>
          )}
        </div>
      </div>
      <nav className="orbit__legend" aria-label="Applications by stage">
        <p className="label">Stage · inner rings are closer to an offer</p>
        <ul>
          {stages.map((s) => {
            const n = s === "PLANNED" ? (counts.get("PLANNED") ?? 0) + (counts.get("DRAFT") ?? 0) : (counts.get(s) ?? 0);
            return (
              <li key={s}>
                <Link to={`/app/applications?status=${s === "PLANNED" ? "PLANNED,DRAFT" : s}`} viewTransition className="orbit__legend-link">
                  <span className="orbit__legend-dot" style={{ background: STATUS_COLOR[s] }} aria-hidden="true" />
                  <span>{STATUS_LABEL[s]}</span>
                  <span className="num orbit__legend-count">{n}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="orbit__key label">
          <span className="orbit__legend-dot" style={{ background: "var(--flare)" }} aria-hidden="true" /> Overdue deadline
        </p>
      </nav>
    </div>
  );
}
