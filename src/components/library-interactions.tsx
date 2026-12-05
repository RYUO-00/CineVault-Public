"use client";

import Form from "next/form";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { ListChecks, X } from "lucide-react";

export function LibraryFilters({ path, children }: { path: string; children: ReactNode }) {
  const router = useRouter();
  return <Form action={path} className="library-toolbar" scroll={false} onChange={event => {
    if (!(event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) || event.target.type === "search") return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) if (typeof value === "string" && value) params.set(key, value);
    router.replace(path + (params.size ? "?" + params.toString() : ""), { scroll: false });
  }}>{children}</Form>;
}

export function LibrarySelection({ bulk, children, resetKey }: { bulk?: ReactNode; children: ReactNode; resetKey: string }) {
  return <SelectionPanel key={resetKey} bulk={bulk}>{children}</SelectionPanel>;
}

function SelectionPanel({ bulk, children }: { bulk?: ReactNode; children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [count, setCount] = useState(0);
  const region = useRef<HTMLElement>(null);
  function toggle() {
    if (active) {
      region.current?.querySelectorAll<HTMLInputElement>('input[name="selection"]').forEach(input => { input.checked = false; });
      setCount(0);
    }
    setActive(!active);
  }
  return <section ref={region} className="library-results" data-selecting={active} onChange={() => {
    if (active) setCount(region.current?.querySelectorAll('input[name="selection"]:checked').length ?? 0);
  }}>
    {bulk && <div className="selection-toolbar">
      <button className="quiet-button" type="button" aria-pressed={active} onClick={toggle}>{active ? <X size={16} /> : <ListChecks size={17} />}{active ? "Cancel" : "Select titles"}</button>
      {active && <><span role="status">{count} selected</span>{count > 0 && bulk}</>}
    </div>}
    {children}
  </section>;
}
