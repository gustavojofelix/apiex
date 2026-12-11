import { Project, User } from './models';

const DAY_MS = 24 * 60 * 60 * 1000;
const days = (from: string, to: string) => Math.max(0, (Date.parse(to) - Date.parse(from)) / DAY_MS);

/** How long each phase of a project's review took, in calendar days. */
export interface ProjectTiming {
  projectId: string;
  code: string;
  title: string;
  status: Project['status'];
  assigneeId: string | null;
  submittedAt: string;
  assignedAt: string | null;
  /** Approval or rejection; null while the review is open. */
  decidedAt: string | null;
  /** Submission to first assignment: the supervisor's part. */
  toAssignDays: number | null;
  /** Assignment to the technician's first action. */
  toFirstActionDays: number | null;
  /** Assignment to decision (or to now), without the time spent waiting for the investor. */
  reviewDays: number | null;
  /** Time the project sat with the investor after corrections were requested. */
  investorDays: number;
  /** Submission to decision (or to now), everything included. */
  totalDays: number;
  /** Times corrections were requested. */
  rounds: number;
}

/**
 * Reads the audit trail of a submitted project. The technician's clock starts
 * at the latest assignment and stops while the investor is making corrections,
 * so a slow investor does not count against the technician.
 */
export function projectTiming(project: Project, now: string): ProjectTiming | null {
  const history = project.history;
  const submitted = history.find((e) => e.type === 'submitted');
  if (!submitted) return null;
  const firstAssigned = history.find((e) => e.type === 'assigned');
  const lastAssigned = history.filter((e) => e.type === 'assigned').at(-1);
  const decision = history.find((e) => e.type === 'approved' || e.type === 'rejected');
  const end = decision?.at ?? now;
  const firstAction = lastAssigned
    ? history.find((e) => e.at >= lastAssigned.at && e.actorId === project.assigneeId && e.type !== 'assigned')
    : undefined;

  let investorDays = 0;
  let investorSinceAssignment = 0;
  let rounds = 0;
  history.forEach((event, index) => {
    if (event.type !== 'changes_requested') return;
    rounds++;
    const back = history.slice(index + 1).find((e) => e.type === 'resubmitted');
    const waited = days(event.at, back?.at ?? end);
    investorDays += waited;
    if (lastAssigned && event.at >= lastAssigned.at) investorSinceAssignment += waited;
  });

  return {
    projectId: project.id,
    code: project.code,
    title: project.details.title,
    status: project.status,
    assigneeId: project.assigneeId,
    submittedAt: submitted.at,
    assignedAt: lastAssigned?.at ?? null,
    decidedAt: decision?.at ?? null,
    toAssignDays: firstAssigned ? days(submitted.at, firstAssigned.at) : null,
    toFirstActionDays: lastAssigned && firstAction ? days(lastAssigned.at, firstAction.at) : null,
    reviewDays: lastAssigned ? Math.max(0, days(lastAssigned.at, end) - investorSinceAssignment) : null,
    investorDays,
    totalDays: days(submitted.at, end),
    rounds,
  };
}

export interface TechnicianStats {
  userId: string;
  name: string;
  /** Assigned and not yet decided. */
  open: number;
  approved: number;
  rejected: number;
  avgReviewDays: number | null;
  avgFirstActionDays: number | null;
  avgRounds: number | null;
}

const average = (values: (number | null)[]): number | null => {
  const numbers = values.filter((v): v is number => v !== null);
  return numbers.length ? numbers.reduce((sum, v) => sum + v, 0) / numbers.length : null;
};

/**
 * One row per technician. Averages cover the projects they decided among
 * `timings`; pass a list already filtered to the period of interest.
 */
export function technicianStats(timings: ProjectTiming[], staff: User[]): TechnicianStats[] {
  return staff
    .filter((user) => user.staffLevel === 'technician')
    .map((user) => {
      const mine = timings.filter((t) => t.assigneeId === user.id);
      const decided = mine.filter((t) => t.decidedAt);
      return {
        userId: user.id,
        name: user.name,
        open: mine.length - decided.length,
        approved: decided.filter((t) => t.status === 'approved').length,
        rejected: decided.filter((t) => t.status === 'rejected').length,
        avgReviewDays: average(decided.map((t) => t.reviewDays)),
        avgFirstActionDays: average(decided.map((t) => t.toFirstActionDays)),
        avgRounds: average(decided.map((t) => t.rounds)),
      };
    });
}

export const averageOf = average;
