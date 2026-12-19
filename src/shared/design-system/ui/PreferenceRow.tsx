import { useId, type ReactNode } from "react";

type ControlLabel = {
  "aria-labelledby": string;
  "aria-describedby"?: string | undefined;
};

/** Shared settings layout. The trailing control owns interaction and state. */
export function PreferenceRow({
  id: rowId,
  variant = "default",
  icon,
  title,
  subtitle,
  trailing,
  controlId,
  accessibleTitle,
  disabled = false,
}: {
  id?: string;
  variant?: "default" | "search";
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode | ((label: ControlLabel) => ReactNode);
  /** Associate the title with a switch, checkbox, or other labelled input. */
  controlId?: string;
  accessibleTitle?: string | undefined;
  disabled?: boolean | undefined;
}) {
  const id = useId();
  const titleId = `${id}-title`;
  const subtitleId = subtitle ? `${id}-subtitle` : undefined;
  const Title = controlId && variant !== "search" ? "label" : "div";
  return (
    <div
      id={rowId}
      data-colmenis-ui=""
      className="colmenis-preference-row"
      data-variant={variant}
      data-disabled={disabled || undefined}
      data-has-icon={icon ? "" : undefined}
    >
      {icon && (
        <span className="colmenis-preference-row-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <div className="colmenis-preference-row-content">
        <Title
          id={titleId}
          className="colmenis-preference-row-label"
          htmlFor={controlId}
          aria-label={accessibleTitle}
        >
          {title}
        </Title>
        {subtitle && (
          <span id={subtitleId} className="colmenis-preference-row-description">
            {subtitle}
          </span>
        )}
      </div>
      {trailing != null && (
        <div className="colmenis-preference-row-trailing">
          {typeof trailing === "function"
            ? trailing({
                "aria-labelledby": titleId,
                "aria-describedby": subtitleId,
              })
            : trailing}
        </div>
      )}
    </div>
  );
}
