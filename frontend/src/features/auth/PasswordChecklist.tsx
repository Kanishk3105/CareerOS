import { PASSWORD_RULES } from "./api";

export function PasswordChecklist({ password }: { password: string }) {
  return (
    <ul className="pw-rules" aria-label="Password requirements">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <li key={rule.label} className={met ? "is-met" : ""}>
            <span className="pw-rules__dot" aria-hidden="true" />
            {rule.label}
            <span className="visually-hidden">{met ? " — met" : " — not yet met"}</span>
          </li>
        );
      })}
    </ul>
  );
}
