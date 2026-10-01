import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Button, ButtonLink, EmptyState, ErrorState, SectionRule, Skeleton } from "../../components/ui/primitives";
import { Reveal, SplitHeadline } from "../../components/experience/motion";
import { userMessage } from "../../services/api/errors";
import type { RecommendationSection, Recommendations, RecommendedJob } from "../../types/api";
import { useRecommendations } from "../insights/api";
import { QuietNote, RecommendationCard } from "../insights/components";
import { ResumeDropzone } from "../resumes/ResumePanel";
import "./recommendations.css";

const SECTIONS: Record<RecommendationSection, { label: string; description: string }> = {
  HIGH_ALIGNMENT: { label: "High alignment", description: "You meet every required skill and the match is 75 or more." },
  GOOD_FIT: { label: "Good fit", description: "A match of 60 or more, with at most one required skill missing." },
  STRETCH: { label: "Stretch", description: "You already meet at least half of what these roles require." },
  SKILL_BUILDING: { label: "Skill-building", description: "A common skill away — learning it opens these and similar roles." },
  SAVED: { label: "Saved", description: "Roles you saved. Finish them with Easy Apply." },
  APPLIED: { label: "Already applied", description: "Your submitted applications, with the match they had." },
};

function Section({ keyName, items }: { keyName: RecommendationSection; items: RecommendedJob[] }) {
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  const shown = all ? items : items.slice(0, 6);
  const { label, description } = SECTIONS[keyName];
  return (
    <section aria-labelledby={`sec-${keyName}`} className="recs__section" id={keyName.toLowerCase()}>
      <SectionRule id={`sec-${keyName}`} label={label} meta={String(items.length).padStart(2, "0")} />
      <p className="muted recs__desc">{description}</p>
      <div className="recs__grid">
        {shown.map((item, i) => (
          <Reveal key={item.job.id} delay={Math.min(i, 5) * 0.05}>
            <RecommendationCard item={item} />
          </Reveal>
        ))}
      </div>
      {items.length > 6 && (
        <div>
          <Button variant="ghost" size="s" onClick={() => setAll((a) => !a)}>
            {all ? "Show fewer" : `Show all ${items.length}`}
          </Button>
        </div>
      )}
    </section>
  );
}

function Direction({ recs }: { recs: Recommendations }) {
  const d = recs.direction;
  return (
    <section aria-labelledby="direction-heading" className="recs__panel recs__direction" data-spotlight>
      <p id="direction-heading" className="label">
        Your strongest direction
      </p>
      {d ? (
        <>
          <p className="display recs__direction-role">{d.role}</p>
          <ul className="recs__evidence">
            {d.evidence.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          <div className="recs__meter" aria-hidden="true">
            <span style={{ width: `${(d.alignedRoles / Math.max(1, d.totalAligned)) * 100}%` }} />
          </div>
          <p className="label">
            {d.alignedRoles} of {d.totalAligned} aligned roles · average match {d.averageScore}
          </p>
        </>
      ) : (
        <p className="muted">No role family stands out yet. Add skills and target roles on your profile to sharpen this.</p>
      )}
    </section>
  );
}

function Gaps({ recs }: { recs: Recommendations }) {
  const max = Math.max(1, ...recs.skillGaps.map((g) => g.roles));
  return (
    <section aria-labelledby="gaps-heading" className="recs__panel">
      <p id="gaps-heading" className="label">
        Skills that would open the most roles
      </p>
      {recs.skillGaps.length === 0 ? (
        <p className="muted">No recurring gaps in roles you're close to.</p>
      ) : (
        <ol className="recs__gaps">
          {recs.skillGaps.map((g) => (
            <li key={g.skill}>
              <Link to={`/app/recommendations?gap=${encodeURIComponent(g.skill)}`} className="recs__gap">
                <span className="recs__gap-name">{g.skill}</span>
                <span className="recs__gap-bar" aria-hidden="true">
                  <span style={{ width: `${(g.roles / max) * 100}%` }} />
                </span>
                <span className="num recs__gap-n">
                  {g.roles} <span className="visually-hidden">roles</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function RecommendationsPage() {
  const recs = useRecommendations();
  const [params, setParams] = useSearchParams();
  const gap = params.get("gap");

  if (recs.isPending) {
    return (
      <div className="recs">
        <Skeleton height={120} />
        <Skeleton height={260} />
      </div>
    );
  }
  if (recs.isError) return <ErrorState message={userMessage(recs.error)} onRetry={() => recs.refetch()} />;

  const data = recs.data.data;
  if (!data) {
    return (
      <div className="recs">
        <header className="recs__head">
          <p className="label">Recommended</p>
          <SplitHeadline text="First, let CareerOS read your career." accent={["read"]} className="display display-l" />
          <p className="lede">Recommendations come from your profile. The fastest way to build it is your resume — you review everything before it's saved.</p>
        </header>
        <ResumeDropzone />
        <p className="muted">
          Or <Link to="/app/profile">fill in your profile by hand</Link>.
        </p>
      </div>
    );
  }

  const all = data.sections.flatMap((s) => s.items);
  const gapRoles = gap ? all.filter((i) => i.missingRequirements.some((m) => m.kind === "REQUIRED" && m.skill === gap.toLowerCase())) : [];
  const nothingAligned = data.top.length === 0;

  return (
    <div className="recs">
      <header className="recs__head">
        <p className="label">Recommended for you</p>
        <SplitHeadline text="Roles that fit you, and why." accent={["why."]} className="display display-l" />
        <p className="recs__basis">
          Scored <strong className="num">{data.basis.jobsConsidered}</strong> active roles against your profile — {data.basis.skills} skills
          {data.basis.targetRoles.length ? `, targeting ${data.basis.targetRoles.join(", ")}` : ", no target roles yet"}. Every score is the deterministic match; every reason comes from the same comparison.
        </p>
      </header>

      {gap && (
        <section aria-labelledby="gap-heading" className="recs__section">
          <SectionRule id="gap-heading" label={`Roles asking for ${gap}`} meta={String(gapRoles.length).padStart(2, "0")} />
          <div className="row wrap">
            <Button variant="quiet" size="s" onClick={() => setParams({})}>
              ← All recommendations
            </Button>
          </div>
          <div className="recs__grid">
            {gapRoles.map((item) => (
              <RecommendationCard key={item.job.id} item={item} />
            ))}
          </div>
        </section>
      )}

      {!gap && (
        <>
          {nothingAligned ? (
            <EmptyState
              title="No strong fits in the catalog yet."
              body="Stretch and skill-building roles are below. Adding skills, years of experience or target roles to your profile changes these scores immediately."
              action={<ButtonLink to="/app/profile#skills">Update skills</ButtonLink>}
            />
          ) : (
            <section aria-labelledby="top-heading" className="recs__section">
              <SectionRule id="top-heading" label="Recommended for you" meta={String(data.top.length).padStart(2, "0")} />
              <div className="recs__top">
                {data.top.map((item, i) => (
                  <Reveal key={item.job.id} delay={i * 0.08}>
                    <RecommendationCard item={item} index={i + 1} featured />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <div className="recs__insights">
            <Direction recs={data} />
            <Gaps recs={data} />
          </div>

          {(Object.keys(SECTIONS) as RecommendationSection[]).map((key) => (
            <Section key={key} keyName={key} items={data.sections.find((s) => s.key === key)?.items ?? []} />
          ))}

          <QuietNote>
            {data.basis.belowThreshold > 0
              ? `${data.basis.belowThreshold} role${data.basis.belowThreshold === 1 ? "" : "s"} where you meet none of the requirements aren't shown. `
              : ""}
            <Link to="/app/jobs">Browse the full catalog</Link> to see every posting.
          </QuietNote>
        </>
      )}
    </div>
  );
}
