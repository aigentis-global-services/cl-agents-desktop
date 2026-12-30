import "../styles/search-field.css";
import { Field } from "./Field";
import { InputGroup } from "./InputGroup";
import { Input } from "@base-ui/react/input";
import { MagnifyingGlassIcon, XIcon } from "../icons/index";
import { useRef, type ComponentProps, type Ref, type ReactNode } from "react";
import { IconButton } from "./IconButton";
import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const copy = plain(
  defineMessages({
    search: { id: "common.search.label", defaultMessage: "Search" },
    clear: { id: "common.search.clear", defaultMessage: "Clear {label}" },
  }),
);

export function SearchField({
  value,
  onValueChange,
  label = activeIntl().formatMessage(copy.search),
  placeholder = activeIntl().formatMessage(copy.search),
  inputRef,
  variant = "default",
  description,
  error,
  prefix,
  trailing,
  ...inputProps
}: {
  inputRef?: Ref<HTMLElement>;
  variant?: "default" | "capsule" | "palette";
  prefix?: ReactNode;
  /** Auxiliary actions after Clear, inside the search frame. */
  trailing?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  value: string;
  onValueChange: (value: string) => void;
  label?: string;
  placeholder?: string;
} & Omit<
  ComponentProps<typeof Input>,
  "value" | "onValueChange" | "className" | "ref" | "render" | "type" | "prefix"
>) {
  const localRef = useRef<HTMLElement | null>(null);
  const clear =
    value || variant === "palette" ? (
      <IconButton
        data-search-clear={variant !== "default" ? "" : undefined}
        data-empty={!value ? "" : undefined}
        tabIndex={!value ? -1 : 0}
        aria-hidden={!value || undefined}
        aria-label={activeIntl().formatMessage(copy.clear, {
          label: label.toLowerCase(),
        })}
        icon={<XIcon size={16} aria-hidden="true" />}
        size="sm"
        disabled={inputProps.disabled || inputProps.readOnly}
        onClick={() => {
          onValueChange("");
          localRef.current?.focus();
        }}
      />
    ) : null;
  const input = (
    <Input
      autoCorrect="off"
      autoCapitalize="none"
      spellCheck={false}
      {...inputProps}
      data-colmenis-ui=""
      className={variant !== "default" ? undefined : "colmenis-input"}
      ref={(node) => {
        localRef.current = node;
        if (typeof inputRef === "function") return inputRef(node);
        if (inputRef) inputRef.current = node;
      }}
      type="search"
      value={value}
      onValueChange={onValueChange}
      placeholder={placeholder}
    />
  );
  const icon =
    variant === "palette" ? null : (
      <MagnifyingGlassIcon size={16} aria-hidden="true" />
    );
  return (
    <Field
      label={label}
      labelVisibility="hidden"
      description={description}
      error={error}
    >
      {variant !== "default" ? (
        <div
          data-colmenis-ui=""
          className="search-field"
          data-variant={variant}
        >
          {icon}
          {prefix}
          {input}
          {clear || trailing ? (
            <span className="search-field-actions">
              {clear}
              {trailing}
            </span>
          ) : null}
        </div>
      ) : (
        <InputGroup
          leading={icon}
          trailing={
            <>
              {clear}
              {trailing}
            </>
          }
        >
          {prefix}
          {input}
        </InputGroup>
      )}
    </Field>
  );
}
