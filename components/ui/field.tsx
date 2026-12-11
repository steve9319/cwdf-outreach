import * as Label from "@radix-ui/react-label";
import { cn } from "@/lib/utils";

export const controlClass =
  "w-full min-h-12 min-w-0 rounded-xl border border-line bg-white px-3 text-base text-ink shadow-sm";

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="mb-4 min-w-0">
      <Label.Root htmlFor={htmlFor} className="mb-1 block text-base font-semibold text-ink">
        {label}
      </Label.Root>
      {children}
      {hint ? <p className="mt-1 text-sm text-ink/70">{hint}</p> : null}
      {error ? (
        <p className="mt-1 text-sm font-semibold text-banner" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function ChoiceGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="mb-4 min-w-0 border-0 p-0">
      <legend className="mb-2 text-base font-semibold">{label}</legend>
      <div className="grid grid-cols-1 gap-2">
        {options.map((option) => {
          const active = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={cn(
                "min-h-12 rounded-xl border-2 px-3 py-3 text-left text-base font-semibold",
                active ? "border-navy bg-navy text-white" : "border-line bg-white text-ink",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
