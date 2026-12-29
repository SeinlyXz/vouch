"use client";

import { useEffect, useRef, useState } from "react";
import type { HandoverInput } from "../services/handover/input";
import { Icon } from "./icons";
import { detail, levels, taskLabel, type Report, type Task } from "./tasks";

type StoredReport = Report & Pick<HandoverInput, "hotel">;
const priorities = Object.keys(levels) as Task["priority"][];
const tabs = ["All items", "Carried over", "New this shift", "Resolved"] as const;
const states = {
  still_open: ["Carried over", "back"],
  new_tonight: ["New this shift", "plus"],
  newly_resolved: ["Resolved", "check"],
  resolved_earlier: ["Resolved", "check"],
} as const;

function shiftDate(date: string, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function format(date: string, short = false) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", timeZone: "UTC",
    ...(!short && { weekday: "short", year: "numeric" }),
  });
}

function Lines({ index }: { index: number }) {
  return <svg className="lines" viewBox="0 0 200 110" fill="none" aria-hidden="true">
    {Array.from({length: 22}, (_, i) => <path key={i} stroke="currentColor" strokeWidth=".85"
      d={[
        `M0 ${138-i*2} C85 ${145-i*3} 107 ${-58+i*6} 212 ${24+i*4}`,
        `M0 ${125+i*2} C72 ${6+i*4} 120 ${175-i*5} 212 ${-16+i*2}`,
        `M0 ${130-i} Q70 ${133-i*5} 124 ${60+i*2} T220 ${5+i*3}`,
      ][index]} />)}
  </svg>;
}

function Board({ report }: { report: Report }) {
  const [priority, setPriority] = useState<Task["priority"]>();
  const [tab, setTab] = useState<string>(tabs[0]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Task>();
  const dialog = useRef<HTMLDialogElement>(null);
  const { items, warnings, sources } = report;
  const pool = items.filter(item => !priority || item.priority === priority);
  // Surface time-sensitive carryovers first within the urgent queue.
  const urgency = (item: Task) => item.priority !== "act" ? 3
    : ["safe", "passports"].includes(item.topic) ? 0 : item.state === "still_open" ? 1 : 2;
  pool.sort((a, b) => urgency(a) - urgency(b));
  const matches = (item: Task, name: string) => name === tabs[0] || states[item.state][0] === name;
  const visible = pool.filter(item => matches(item, tab) &&
    [item.text, taskLabel(item), item.room].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const flags = (item: Task) => warnings.filter(w => item.refs.some(id => w.startsWith(id + " ")));

  function open(item?: Task) {
    setSelected(item);
    dialog.current?.showModal();
  }

  return <>
    <section className="metrics" aria-label="Filter by priority">
      {priorities.map((key, index) => {
        const level = levels[key];
        const group = items.filter(i => i.priority === key);
        const count = group.filter(i => i.state === "still_open").length;
        return <button key={key} className={key} aria-pressed={priority === key}
          onClick={() => { setPriority(priority === key ? undefined : key); setTab(tabs[0]); }}>
          <Lines index={index} />
          <span><Icon name={level.icon} size={20} />{level.label}</span>
          <span><strong>{group.length}</strong>
            <small>{key === "fyi" ? "shift updates" : `${count} carried over`}</small>
          </span>
        </button>;
      })}
    </section>
    <div className="tools">
      <nav aria-label="Filter by shift status">
        {tabs.map(name => <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
          {name}<small>{pool.filter(i => matches(i, name)).length}</small>
        </button>)}
      </nav>
      <div className="controls">
        {warnings.length > 0 && <button className="outline" onClick={() => open()}>
          <Icon name="alert" size={16}/>{warnings.length} warnings
        </button>}
        <label className="search"><Icon name="search" size={17}/>
          <input type="search" placeholder="Search tasks or rooms" aria-label="Search tasks or rooms"
            value={query} onChange={e => setQuery(e.target.value)} />
        </label>
      </div>
    </div>
    {priority && <button className="clear" onClick={() => setPriority(undefined)}>
      {levels[priority].label} only <Icon name="close" size={15}/>
    </button>}
    <section aria-label="Handover items" className="list">
      <div className="row labels" aria-hidden="true">
        <span>Priority</span><span>Task / update</span><span>Room</span><span>Shift status</span><span>Sources</span>
      </div>
      {visible.map(item => {
        const [state, icon] = states[item.state];
        return <button key={item.refs.at(-1)} className="row task" onClick={() => open(item)}>
          <span className={`badge ${item.priority}`}><Icon name={levels[item.priority].icon} size={15}/>
            {levels[item.priority].label}</span>
          <span className="copy"><strong>{taskLabel(item)}</strong>
            <span>{detail(item)}</span>
            {flags(item).some(w => /departure date|refers to tomorrow/i.test(w)) &&
              <small>Confirm departure date · Logged {format(item.date, true)}</small>}
          </span>
          <span className="room">{item.room || "—"}</span>
          <span className="state"><Icon name={icon} size={16}/>{state}</span>
          <span className="refs"><Icon name="file" size={16}/>{item.refs.length}
            <Icon name="right" size={18}/></span>
        </button>;
      })}
      {!visible.length && <div className="notice" role="status">
        {!items.length ? warnings.join(" ") || "No items for this morning." : "No items match these filters."}
        {!!items.length && <button className="outline" onClick={() => {
          setQuery(""); setPriority(undefined); setTab(tabs[0]);
        }}>Clear filters</button>}
      </div>}
    </section>
    <dialog ref={dialog} aria-labelledby="details-title" onClick={e => {
      if (e.target === dialog.current) dialog.current.close();
    }}>
      <article>
        <div className="dialog-head"><h2 id="details-title">{selected ? taskLabel(selected) : "Handover warnings"}</h2>
          <button aria-label="Close" className="outline" onClick={() => dialog.current?.close()}><Icon name="close"/></button>
        </div>
        {selected && <p>{selected.text}</p>}
        {(selected ? flags(selected) : warnings).map(w => <p className="warning" key={w}><Icon name="alert"/>{w}</p>)}
        {selected && <><h3>Original sources</h3>
          {selected.refs.map(id => <div className="source" key={id}>
            <code>{id}</code><p>{sources[id].text}</p>
          </div>)}</>}
      </article>
    </dialog>
  </>;
}

export default function Dashboard() {
  const [requested, setRequested] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [report, setReport] = useState<StoredReport>();
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");

  useEffect(() => {
    const controller = new AbortController();
    const query = requested ? `?morningDate=${encodeURIComponent(requested)}` : "";
    fetch(`/api/dashboard${query}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Could not load handover");
        const data: StoredReport = await response.json();
        if (!controller.signal.aborted) {
          setReport(data);
          setStatus("ready");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, [requested, attempt]);

  const notice = status === "error" ? <div className="notice" role="alert">Couldn’t load the handover.
    <button className="outline" onClick={() => { setStatus("loading"); setAttempt(a => a+1); }}>Retry</button>
  </div> : <div role="status" className="notice">Loading handover…</div>;

  if (!report) return <main>{notice}</main>;
  const date = requested ?? report.morningDate;

  function change(next: string) {
    if (next && date !== next) { setStatus("loading"); setRequested(next); }
  }

  return <>
    <header>
      <div className="brand"><i aria-hidden="true"/>{report.hotel.name}</div>
      <div className="controls">
        <span className="zone"><Icon name="clock" size={16}/> Hotel time · UTC{report.hotel.timezone}</span>
        <button className="outline" disabled={status !== "ready"} onClick={() => window.print()}>
          <Icon name="print" size={17}/> Print
        </button>
      </div>
    </header>
    <main>
      <div className="heading">
        <div><h1>Shift handover</h1>
          <p><Icon name="moon" size={17}/>Night shift <span>·</span> {format(shiftDate(date,-1),true)}, 23:00 – {format(date,true)}, 07:00</p>
        </div>
        <div className="date">
          <button disabled={date <= "0001-01-02"} aria-label="Previous morning" onClick={() => change(shiftDate(date,-1))}><Icon name="left"/></button>
          <label><Icon name="calendar"/>{format(date)}<Icon name="down" size={15}/>
            <input aria-label="Handover morning" type="date" value={date} min="0001-01-02" max="9999-12-30"
              onClick={e => e.currentTarget.showPicker?.()} onChange={e => change(e.target.value)} />
          </label>
          <button disabled={date >= "9999-12-30"} aria-label="Next morning" onClick={() => change(shiftDate(date,1))}><Icon name="right"/></button>
        </div>
      </div>
      {status === "ready" ? <Board report={report}/> : notice}
    </main>
  </>;
}
