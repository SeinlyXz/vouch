export const instruction = /ignore (?:all|previous|prior)|system (?:note|prompt)|mark (?:it|this) approved|无视.*指令/i;
export const negative = /\b(?:not (?:yet )?(?:fixed|resolved|repaired|settled|charged)|unresolved|still (?:broken|leaking|pending)|awaiting (?:repair|approval))\b|未解决|没修好/i;

const completion = /\b(?:fixed|resolved|repaired|settled|completed|stopped|restored|replaced|collected)\b|已解决|已修好|settle 了/i;
const uncertain = /\b(?:maybe|assume|apparently|possibly|suspect|unconfirmed|if|never|wasn't|isn't|hasn't|not|could|should|will|needs?|please|would|might)\b|[?？]|可能|没有/i;

export function verifyStatus(status: string, source: string) {
  if (instruction.test(source)) return { status: "pending", warnings: ["Untrusted message. Verify independently."] };
  if (status === "resolved" && (!completion.test(source) || negative.test(source) || uncertain.test(source))) {
    return { status: "pending", warnings: ["Resolution unconfirmed. Verify the original log."] };
  }
  return { status, warnings: [] as string[] };
}

// Use the last explicit calendar date in the closest shift heading when present.
export function headingDate(paragraphs: string[], index: number) {
  for (let i = index; i >= 0; i--) {
    const heading = paragraphs[i].split(/\r?\n/).find(line => /^#{1,6}\s/.test(line));
    if (!heading) continue;
    const iso = heading.match(/\b\d{4}-\d{2}-\d{2}\b/g)?.at(-1);
    if (iso) return iso;
    const dates = [...heading.matchAll(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/gi)];
    const end = dates.at(-1);
    if (end && (dates.length > 1 || /morning/i.test(heading))) {
      const month = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(end[2].toLowerCase()) / 3 + 1;
      return `-${String(month).padStart(2,"0")}-${end[1].padStart(2,"0")}`;
    }
    return;
  }
}
