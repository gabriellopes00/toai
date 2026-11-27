import { Check, ChevronDown } from "lucide-react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input data-slot="input" className={cn("ui-field", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn("ui-field ui-textarea", className)} {...props} />;
}

export function SelectField({ label, className, children, ...props }: ComponentProps<"select"> & { label: string }) {
  const id = useId();

  return (
    <label className="field-label">
      <span id={id}>{label}</span>
      <span className="ui-select">
        <select data-slot="native-select" aria-labelledby={id} className={cn("ui-field", className)} {...props}>{children}</select>
        <ChevronDown aria-hidden="true" size={16} />
      </span>
    </label>
  );
}

export function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root data-slot="checkbox" className={cn("ui-checkbox", className)} {...props}>
      <CheckboxPrimitive.Indicator>
        <Check size={13} strokeWidth={2.6} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
