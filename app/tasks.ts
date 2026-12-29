import type { reconcile } from "../services/handover/reconcile";

export type Report = ReturnType<typeof reconcile>;
export type Task = Report["items"][number];

export const levels = {
  act: { label: "Act now", icon: "alert" },
  pending: { label: "Follow up", icon: "clock" },
  fyi: { label: "For information", icon: "info" },
} as const;

const actions: Record<string, string> = {
  passports: "Check passport scans and reporting deadlines",
  deposit: "Verify the outstanding deposit with finance",
  occupancy_discrepancy: "Confirm occupancy before further billing",
  safe: "Confirm safe access and departure time",
  early_checkout_request: "Verify the early checkout request",
  charge_dispute: "Investigate the disputed no-show charge",
  aircon: "Follow up on the air conditioning repair",
  check_in_issue: "Verify the booking details",
  guest_message: "Review the guest message",
  damage_report: "Verify damage evidence and approval",
  complaint: "Follow up on the guest complaint",
  incident: "Review the overnight incident",
  maintenance: "Follow up with maintenance",
  facilities: "Check the facilities issue",
};

export function taskLabel(task: Task) {
  const fallback = task.topic.replaceAll("_", " ");
  if (task.priority !== "fyi" && Object.hasOwn(actions, task.topic)) return actions[task.topic];
  return fallback.charAt(0).toUpperCase() + fallback.slice(1);
}

export function detail(task: Task) {
  const marker = `[${task.date}] `;
  return task.text.includes(marker) ? task.text.slice(task.text.indexOf(marker) + marker.length) : task.text;
}
