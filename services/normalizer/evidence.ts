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

// Only expose known operational categories. An arbitrary model label becomes
// a visible dashboard title, so free-form labels must never reach that view.
const topics = new Map<string, RegExp>([
  ["maintenance", /maintenance|broken|repair|fix|leak|shower|aircon|safe|维修|修好|空调|保险箱|坏/i],
  ["facilities", /facilit|corridor|leak|drip|走廊|漏水/i],
  ["complaint", /complain|noise|wi-?fi|angry|投诉|噪音/i],
  ["compliance", /immigration|passport|reporting|护照/i],
  ["deposit_issue", /deposit|押金/i],
  ["check_in_issue", /booking|check.in|入住|预订/i],
  ["check_in", /check.in|arrival|入住/i],
  ["early_checkout_request", /check.?out|departure|退房/i],
  ["no_show", /no.show|did not arrive|未入住/i],
  ["finance_note", /charge|fee|refund|payment|费用|退款/i],
  ["damage_report", /damag|cracked|损坏/i],
  ["occupancy_discrepancy", /in.house|occupancy|vacant|空房/i],
  ["guest_message", /message|note|留言/i],
  ["incident", /incident|unwell|ambulance|事故/i],
  ["note", /./],
]);

export function supportedType(type: string, source: string) {
  if (instruction.test(source)) return "guest_message";
  return topics.get(type)?.test(source) ? type : "note";
}
