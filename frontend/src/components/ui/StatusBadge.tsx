import type { ApplicationStatus } from "../../types/api";
import { STATUS_COLOR, STATUS_LABEL } from "../../utils/format";

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span className="status">
      <span className="status__dot" style={{ background: STATUS_COLOR[status] }} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}
