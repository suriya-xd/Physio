import type { ExercisePlan, PrescribedExercise } from "../../shared/types";

function dosage(e: PrescribedExercise): string {
  const parts = [`${e.sets} sets`];
  if (e.reps !== null) parts.push(`${e.reps} reps`);
  if (e.holdSeconds !== null) parts.push(`hold ${e.holdSeconds} s`);
  return `${parts.join(" × ")} — ${e.frequency}`;
}

export function ExercisePlanCard({ plan }: { plan: ExercisePlan }) {
  return (
    <section className="plan-card" aria-label="Exercise plan">
      <p className="plan-summary">{plan.summary}</p>
      <ol className="plan-list">
        {plan.exercises.map((e) => (
          <li key={e.exerciseId} className="exercise">
            <h3>{e.name}</h3>
            <p className="dosage">{dosage(e)}</p>
            <ol type="a">
              {e.instructions.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <p className="rationale">{e.rationale}</p>
          </li>
        ))}
      </ol>
      {plan.stopIf.length > 0 && (
        <div className="plan-note plan-note--stop">
          <h3>Stop if</h3>
          <ul>
            {plan.stopIf.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {plan.cautions.length > 0 && (
        <div className="plan-note">
          <h3>Cautions</h3>
          <ul>
            {plan.cautions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
