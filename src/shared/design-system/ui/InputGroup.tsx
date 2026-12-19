import type { ReactNode, ComponentProps } from "react";

/** Shared frame for SearchField and Combobox; the native control keeps focus. */
export function InputGroup({
  children,
  leading,
  trailing,
  wrap = false,
  surface = "inset",
  ...props
}: Omit<ComponentProps<"div">, "className"> & {
  surface?: "inset" | "panel";
  children?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Keep a text affix inside the frame when it needs its own line. */
  wrap?: boolean;
}) {
  return (
    <div
      {...props}
      data-colmenis-ui=""
      data-surface={surface}
      data-wrap={wrap ? "" : undefined}
      className="colmenis-input-group"
    >
      {leading && <span className="colmenis-input-leading">{leading}</span>}
      {children}
      {trailing !== undefined && (
        <span className="colmenis-input-trailing">{trailing}</span>
      )}
    </div>
  );
}
