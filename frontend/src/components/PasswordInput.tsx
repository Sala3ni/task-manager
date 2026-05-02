import { useId, useState } from "react";

type Props = {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
};

export function PasswordInput({
  label,
  value,
  onChange,
  autoComplete,
  required,
  minLength,
}: Props) {
  const id = useId();
  const [show, setShow] = useState(false);

  return (
    <label className="password-field">
      <span className="password-field-label">{label}</span>
      <div className="password-field-row">
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          minLength={minLength}
        />
        <button
          type="button"
          className="btn password-toggle"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
          tabIndex={-1}
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
    </label>
  );
}
