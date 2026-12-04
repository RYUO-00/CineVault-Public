"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function PasswordField({ label = "Password", autoComplete }: {
  label?: string;
  autoComplete: "current-password" | "new-password";
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const action = visible ? "Hide password" : "Show password";

  return <div className="password-field">
    <label htmlFor={id}>{label}</label>
    <div className="password-control">
      <input id={id} name="password" type={visible ? "text" : "password"} required minLength={8} maxLength={128}
        autoComplete={autoComplete} autoCapitalize="none" spellCheck={false} />
      <button type="button" className="icon-button password-toggle" aria-controls={id}
        aria-label={action} title={action} onClick={() => setVisible(current => !current)}>
        {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
      </button>
    </div>
  </div>;
}
