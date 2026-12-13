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
      <p>{plan.summary}</p>
      <ol>
        {plan.exercises.map((e) => (
          <li key={e.exerciseId}>
            <h4>{e.name}</h4>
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
        <div>
          <h4>Stop if</h4>
          <ul>
            {plan.stopIf.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {plan.cautions.length > 0 && (
        <div>
          <h4>Cautions</h4>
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
