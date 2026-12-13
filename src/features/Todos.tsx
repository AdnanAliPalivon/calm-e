import { useState } from "react";
import { update, useData } from "@/domain/store";
import { uid } from "@/domain/model";

/** One to-do list, shared by Today and Debrief. */
export function Todos() {
  const { todos } = useData();
  const [t, setT] = useState("");
  const add = () => {
    const text = t.trim().slice(0, 300);
    if (!text) return;
    update((d) => ({ ...d, todos: [...d.todos, { id: uid(), text, done: false }] }));
    setT("");
  };
  return (
    <div className="card rise" style={{ animationDelay: ".16s" }}>
      {todos.map((x) => (
        <div key={x.id} className="row">
          <button type="button" role="checkbox" aria-checked={x.done} aria-label={x.text} className="check press" onClick={() => update((d) => ({ ...d, todos: d.todos.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) }))}>
            {x.done && <svg className="pop" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg>}
          </button>
          <span style={{ flex: 1, minWidth: 0, textDecoration: x.done ? "line-through" : undefined, color: x.done ? "var(--label3)" : undefined, transition: "color .3s" }}>{x.text}</span>
          <button type="button" className="text-btn press" aria-label={`Delete ${x.text}`} onClick={() => update((d) => ({ ...d, todos: d.todos.filter((y) => y.id !== x.id) }))} style={{ color: "var(--label3)", fontSize: 20, fontWeight: 400 }}>×</button>
        </div>
      ))}
      <div className="row" style={{ gap: 8 }}>
        <input className="field" value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add a to-do" aria-label="Add a to-do" maxLength={300} enterKeyHint="done" />
        <button type="button" className="pill primary press" onClick={add} style={{ padding: "0 16px" }}>Add</button>
      </div>
    </div>
  );
}
