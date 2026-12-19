import { Field as BaseField } from "@base-ui/react/field";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { Radio as BaseRadio } from "@base-ui/react/radio";
import { useId, type ComponentProps, type ReactNode } from "react";
import { CheckIcon } from "../icons";

/** Compose inside Field so each Radio has its own labelled Field.Item. */
export function RadioGroup<Value>({
  children,
  size = "md",
  ...props
}: Omit<BaseRadioGroup.Props<Value>, "className"> & { size?: "sm" | "md" }) {
  return (
    <BaseRadioGroup
      {...props}
      data-colmenis-ui=""
      data-size={size}
      className="colmenis-radio-group"
    >
      {children}
    </BaseRadioGroup>
  );
}

export function Radio({
  label,
  description,
  variant = "default",
  size = "md",
  id,
  ...props
}: Omit<ComponentProps<typeof BaseRadio.Root>, "className" | "children"> & {
  label: ReactNode;
  description?: ReactNode;
  variant?: "default" | "card" | "tile" | "row";
  size?: "sm" | "md";
}) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const descriptionId = `${controlId}-description`;
  return (
    <BaseField.Item>
      <label
        className="colmenis-choice"
        data-variant={variant}
        data-size={size}
        htmlFor={controlId}
      >
        <BaseRadio.Root
          {...props}
          id={controlId}
          aria-labelledby={props["aria-labelledby"] ?? `${controlId}-label`}
          aria-describedby={
            [props["aria-describedby"], description ? descriptionId : undefined]
              .filter(Boolean)
              .join(" ") || undefined
          }
          data-colmenis-ui=""
          className="colmenis-radio"
          data-variant={variant}
          data-size={size}
        >
          {variant === "row" ? (
            <BaseRadio.Indicator className="colmenis-radio-check">
              <CheckIcon aria-hidden="true" />
            </BaseRadio.Indicator>
          ) : (
            variant !== "tile" && (
              <BaseRadio.Indicator className="colmenis-radio-indicator" />
            )
          )}
        </BaseRadio.Root>
        <span>
          <span id={`${controlId}-label`} className="colmenis-choice-label">
            {label}
          </span>
          {description && (
            <span id={descriptionId} className="colmenis-choice-description">
              {description}
            </span>
          )}
        </span>
      </label>
    </BaseField.Item>
  );
}
