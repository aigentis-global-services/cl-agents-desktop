import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { useId, type ComponentProps, type ReactNode } from "react";
import { CaretDownIcon, CircleNotchIcon, CheckIcon } from "../icons";
import { Field } from "./Field";
import { InputGroup } from "./InputGroup";
import { IconButton } from "./IconButton";
import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const copy = plain(
  defineMessages({
    search: { id: "common.combobox.search", defaultMessage: "Search" },
  }),
);

/** Shared presentation; callers retain filtering, custom values and async work. */
function Control({
  label,
  triggerLabel,
  labelVisibility = "visible",
  loading = false,
  onBrowse,
  leading,
  appearance = "field",
  description,
  error,
  id,
  ...props
}: Omit<ComponentProps<typeof BaseCombobox.Input>, "className" | "render"> & {
  label: string;
  labelVisibility?: "visible" | "hidden";
  description?: ReactNode;
  error?: ReactNode;
  triggerLabel: string;
  loading?: boolean;
  onBrowse?: () => void;
  leading?: ReactNode;
  /** `chip` drops the field's surface and browse button until hovered or
   * opened, for a choice that reads as a label. */
  appearance?: "field" | "chip";
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <Field
      label={label}
      labelVisibility={labelVisibility}
      controlId={inputId}
      description={description}
      error={error}
    >
      <BaseCombobox.InputGroup
        render={
          <InputGroup
            data-appearance={appearance === "field" ? undefined : appearance}
            leading={leading}
            trailing={
              <BaseCombobox.Trigger
                tabIndex={0}
                aria-labelledby={undefined}
                aria-label={triggerLabel}
                disabled={props.disabled || props.readOnly}
                onClick={onBrowse}
                render={
                  <IconButton
                    aria-label={triggerLabel}
                    size="sm"
                    icon={
                      loading ? (
                        <CircleNotchIcon
                          size={16}
                          className="motion-safe:animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <CaretDownIcon
                          size={16}
                          className="colmenis-dropdown-chevron"
                          aria-hidden="true"
                        />
                      )
                    }
                  />
                }
              />
            }
          />
        }
      >
        <BaseCombobox.Input
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          {...props}
          id={inputId}
          data-colmenis-ui=""
          className="colmenis-input"
          aria-busy={loading || undefined}
        />
      </BaseCombobox.InputGroup>
    </Field>
  );
}

/** A button-style field for comboboxes whose search input lives in the popup. */
function Trigger({
  label,
  children,
  error,
  disabled,
}: {
  label: string;
  children: ReactNode;
  error?: ReactNode;
  disabled?: boolean | undefined;
}) {
  return (
    <Field label={label} error={error}>
      <BaseCombobox.Trigger
        aria-label={label}
        disabled={disabled}
        data-colmenis-ui=""
        className="colmenis-input colmenis-select-trigger"
      >
        <span className="colmenis-select-value">{children}</span>
        <CaretDownIcon
          size={16}
          className="colmenis-dropdown-chevron"
          aria-hidden="true"
        />
      </BaseCombobox.Trigger>
    </Field>
  );
}

function Search() {
  return (
    <div className="p-2">
      <BaseCombobox.Input
        aria-label={activeIntl().formatMessage(copy.search)}
        placeholder={activeIntl().formatMessage(copy.search)}
        data-colmenis-ui=""
        className="colmenis-input"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
      />
    </div>
  );
}

function Popup({
  children,
  empty,
  className = "",
  collisionBoundary,
  side = "bottom",
  collisionAvoidance,
  size = "default",
  search = false,
}: {
  children: ReactNode;
  search?: boolean;
  empty: ReactNode;
  className?: string | undefined;
  /** Compact keeps search visible above a bounded, scrollable result list. */
  size?: "default" | "compact";
  side?: ComponentProps<typeof BaseCombobox.Positioner>["side"];
  collisionAvoidance?: ComponentProps<
    typeof BaseCombobox.Positioner
  >["collisionAvoidance"];
  /** Constrain nested choices to their containing surface; Base UI owns sizing. */
  collisionBoundary?: ComponentProps<
    typeof BaseCombobox.Positioner
  >["collisionBoundary"];
}) {
  return (
    <BaseCombobox.Portal>
      <BaseCombobox.Positioner
        side={side}
        sideOffset={4}
        collisionBoundary={collisionBoundary}
        collisionAvoidance={collisionAvoidance}
        className="colmenis-select-positioner"
      >
        <BaseCombobox.Popup
          data-colmenis-ui=""
          className={`colmenis-select-popup text-body ${className}`}
          data-variant="field"
          data-combobox-size={size}
          initialFocus={search ? true : undefined}
        >
          {search && <Search />}
          <BaseCombobox.Empty className="colmenis-combobox-empty">
            {empty}
          </BaseCombobox.Empty>
          {children}
        </BaseCombobox.Popup>
      </BaseCombobox.Positioner>
    </BaseCombobox.Portal>
  );
}

function Item({
  children,
  description,
  ...props
}: Omit<ComponentProps<typeof BaseCombobox.Item>, "className" | "render"> & {
  description?: ReactNode;
}) {
  return (
    <BaseCombobox.Item
      {...props}
      className="colmenis-select-option colmenis-combobox-option"
    >
      <span className="colmenis-combobox-item-content">
        <span>{children}</span>
        {description && (
          <span className="text-body-sm text-subtle">{description}</span>
        )}
      </span>
      <BaseCombobox.ItemIndicator
        className="colmenis-combobox-indicator"
        keepMounted
      >
        <CheckIcon size={16} aria-hidden="true" />
      </BaseCombobox.ItemIndicator>
    </BaseCombobox.Item>
  );
}

export const Combobox = {
  Root: BaseCombobox.Root,
  Control,
  Trigger,
  Popup,
  List: BaseCombobox.List,
  Item,
};
