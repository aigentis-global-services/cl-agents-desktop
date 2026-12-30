import { useState, type ReactNode } from "react";
import { modelLogo, type ModelChoice } from "./ModelPicker";
import {
  CaretDownIcon,
  CheckIcon,
  LightningIcon,
  ArrowsSplitIcon,
} from "../../shared/design-system/icons";
import { Button } from "../../shared/design-system/ui/Button";
import { ChoiceRow } from "../../shared/design-system/ui/ChoiceRow";
import { PreferenceRow } from "../../shared/design-system/ui/PreferenceRow";
import styles from "./ModelFamilyMenu.module.css";
import {
  MenuRoot,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuGroup,
  MenuGroupLabel,
  MenuSeparator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSubmenu,
  MenuSubmenuTrigger,
  MenuSubmenuPopup,
} from "../../shared/design-system/ui/Menu";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    fast: { id: "agents.modelMenu.fast", defaultMessage: "Fast" },
    fastSuffix: {
      id: "agents.modelMenu.fastSuffix",
      defaultMessage: " · Fast",
    },
    default: { id: "agents.modelMenu.default", defaultMessage: "Default" },
    familyModels: {
      id: "agents.modelMenu.familyModels",
      defaultMessage: "{family} models",
    },
    editConfiguration: {
      id: "agents.modelMenu.editConfiguration",
      defaultMessage: "Edit configuration",
    },
    customModel: {
      id: "agents.modelMenu.customModel",
      defaultMessage: "Custom model",
    },
    effortOf: {
      id: "agents.modelMenu.effortOf",
      defaultMessage: "{model} thinking effort",
    },
    loadingLevels: {
      id: "agents.modelMenu.loadingLevels",
      defaultMessage: "Loading thinking levels…",
    },
    levelsFailed: {
      id: "agents.modelMenu.levelsFailed",
      defaultMessage: "Could not load thinking levels",
    },
    useModel: { id: "agents.modelMenu.useModel", defaultMessage: "Use model" },
  }),
);

/** A bolt after the name marks a low-latency model; its text stays for
 * screen readers and the trigger's accessible name. */
function FastMark() {
  return (
    <span className={styles.fast} title={t(txt.fast)}>
      <LightningIcon size={14} aria-hidden="true" />
      <span className="sr-only">{t(txt.fast)}</span>
    </span>
  );
}

/** Menu rows space their children apart; one inline run keeps the mark
 * attached to the name instead of floating as its own column. */
function ModelName({
  model,
  label,
  mark = true,
}: {
  model: ModelChoice;
  label: string;
  mark?: boolean;
}) {
  return model.fast && mark ? (
    <span className={styles.name}>
      {label} <FastMark />
    </span>
  ) : (
    label
  );
}

/** Catalogs expose IDs, not a common family field. Unknown IDs remain available. */
export function modelFamily(model: ModelChoice): string {
  if (model.family) return model.family;
  const name = `${model.id} ${model.label}`.toLowerCase();
  for (const [family, pattern] of [
    ["OpenAI", /codex|gpt|openai|(?:^|[\s/._-])o[134](?:[\s/._-]|$)/],
    ["Claude", /claude|anthropic|sonnet|opus|haiku|fable/],
    ["Kimi", /kimi|moonshot/],
    ["Gemini", /gemini/],
    ["DeepSeek", /deepseek/],
    ["Qwen", /qwen/],
    ["Llama", /llama/],
    ["Mistral", /mistral|mixtral|codestral/],
    ["Grok", /grok/],
    ["GLM", /(?:^|[\s/._-])glm(?:[\s/._-]|\d|$)|zhipu|z[.-]ai/],
  ] as const)
    if (pattern.test(name)) return family;
  return "Other";
}

export function ModelFamilyMenu({
  leading,
  inherited = false,
  valueSuffix,
  appearance = "outlined",
  resetLabel,
  label,
  effort,
  effortLabel,
  onEffortChange,
  compact = false,
  onConfigure,
  models,
  selected,
  defaultChoice,
  disabled,
  loading = false,
  description,
  align = "start",
  onChange,
  onCustom,
}: {
  leading?: ReactNode;
  inherited?: boolean;
  valueSuffix?: string | undefined;
  appearance?: "outlined" | "glass-ghost" | "inverted";
  resetLabel?: string | undefined;
  label: string;
  effort?: string | undefined;
  effortLabel?: string | undefined;
  onEffortChange?: ((model: string, effort: string) => void) | undefined;
  compact?: boolean;
  onConfigure?: (() => void) | undefined;
  models: readonly ModelChoice[];
  selected: ModelChoice;
  defaultChoice?: ModelChoice | undefined;
  disabled: boolean;
  loading?: boolean;
  description?: string | undefined;
  align?: "start" | "center" | "end";
  onChange(id: string): void;
  onCustom?: (() => void) | undefined;
}) {
  // Routes are listed on their own up front, beside Default, not in a family.
  const routes = models.filter((model) => model.route);
  const families = new Map<string, ModelChoice[]>();
  for (const model of models) {
    if (model.route) continue;
    const family = modelFamily(model);
    families.set(family, [...(families.get(family) ?? []), model]);
  }
  const hasFamilyLogos = [...families.keys()].some((family) =>
    modelLogo(family),
  );
  // Routes' marks need the leading column too.
  const leadingColumn = hasFamilyLogos || routes.length > 0;
  // Fast models get their own section up front, so the quick choices are one
  // click away; they stay in their families too. A catalog of only fast (or
  // no fast) models gains nothing from a separate section.
  const fastModels = models.filter((model) => model.fast && !model.route);
  const fastSection =
    fastModels.length > 0 && fastModels.length < models.length - routes.length;
  const selectedLabel = `${selected.label}${selected.fast ? t(txt.fastSuffix) : ""}${valueSuffix ?? (inherited && selected.description ? ` · ${selected.description}` : "")}`;
  const choiceRow = (model: ModelChoice, inFastSection: boolean) => {
    const leading = inFastSection && hasFamilyLogos && (
      <span className="colmenis-select-leading" aria-hidden="true">
        {modelLogo(modelFamily(model))}
      </span>
    );
    return onEffortChange && (model.efforts?.length || model.loadEfforts) ? (
      <EffortMenu
        key={`${model.effortScope ?? ""}:${model.id}`}
        model={model}
        leading={leading}
        mark={!inFastSection}
        selected={selected.id === model.id}
        effort={effort ?? ""}
        onChange={onEffortChange}
      />
    ) : (
      <MenuRadioItem key={model.id} value={model.id} closeOnClick>
        {leading}
        <ModelName
          model={model}
          mark={!inFastSection}
          label={
            model.unlisted && model.description
              ? `${model.label} · ${model.description}`
              : model.label
          }
        />
      </MenuRadioItem>
    );
  };
  const menu = (
    <MenuRoot>
      <MenuTrigger
        disabled={disabled || loading}
        render={(props) => (
          <Button
            {...props}
            disabled={disabled}
            loading={loading}
            focusableWhenDisabled={loading && !disabled}
            variant={appearance === "outlined" ? "outline" : appearance}
            shape="control"
            size={appearance === "glass-ghost" ? "xs" : "sm"}
            aria-label={`${label}: ${selectedLabel}${effortLabel ? `, ${effortLabel}` : ""}`}
            title={selectedLabel}
          >
            {leading && (
              <span className="colmenis-select-leading" aria-hidden="true">
                {leading}
              </span>
            )}
            {selected.route ? (
              <ArrowsSplitIcon
                className="colmenis-select-leading"
                size={20}
                aria-hidden="true"
              />
            ) : (
              modelLogo(modelFamily(selected), "colmenis-select-leading")
            )}
            <span className={styles.value}>
              <span className={`colmenis-select-value ${styles.model}`}>
                {selected.label}
              </span>
              {selected.fast && <FastMark />}
              {valueSuffix && (
                <span className="colmenis-select-value-suffix text-subtle">
                  {valueSuffix}
                </span>
              )}
              {effortLabel && (
                <span className={`${styles.effort} text-body-sm text-subtle`}>
                  {effortLabel}
                </span>
              )}
            </span>
            <CaretDownIcon size={16} aria-hidden="true" />
          </Button>
        )}
      />
      <MenuPopup aria-label={label} align={align}>
        {defaultChoice && (
          <MenuRadioGroup
            value={inherited ? "" : selected.id}
            onValueChange={(id) => onChange(id)}
          >
            <MenuRadioItem
              value=""
              aria-label={t(txt.default)}
              aria-description={defaultChoice.description}
              closeOnClick
            >
              {leadingColumn && (
                <span className="colmenis-select-leading" aria-hidden="true" />
              )}
              <ChoiceRow
                label={t(txt.default)}
                description={defaultChoice.description}
              />
            </MenuRadioItem>
          </MenuRadioGroup>
        )}
        {routes.length > 0 && (
          <>
            <MenuRadioGroup
              value={inherited ? "" : selected.id}
              onValueChange={(id) => onChange(id)}
            >
              {routes.map((model) => (
                <MenuRadioItem
                  key={model.id}
                  value={model.id}
                  aria-label={model.label}
                  aria-description={model.description}
                  closeOnClick
                >
                  {/* A split arrow marks a route: it picks the model per turn. */}
                  <span className="colmenis-select-leading" aria-hidden="true">
                    <ArrowsSplitIcon size={20} aria-hidden="true" />
                  </span>
                  <ChoiceRow
                    label={model.label}
                    description={model.description}
                  />
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
            {families.size > 0 && <MenuSeparator />}
          </>
        )}
        {fastSection && (
          <>
            <MenuGroup>
              <MenuGroupLabel emphasis="quiet">
                <span className={styles.name}>
                  <LightningIcon size={14} aria-hidden="true" />
                  {t(txt.fast)}
                </span>
              </MenuGroupLabel>
              <MenuRadioGroup
                value={selected.id}
                onValueChange={(id) => onChange(id)}
              >
                {fastModels.map((model) => choiceRow(model, true))}
              </MenuRadioGroup>
            </MenuGroup>
            <MenuSeparator />
          </>
        )}
        {[...families]
          .sort(([a], [b]) =>
            a === "Other" ? 1 : b === "Other" ? -1 : a.localeCompare(b),
          )
          .map(([family, choices]) => (
            <MenuSubmenu key={family}>
              <MenuSubmenuTrigger>
                {leadingColumn && (
                  <span className="colmenis-select-leading" aria-hidden="true">
                    {modelLogo(family)}
                  </span>
                )}
                {family}
              </MenuSubmenuTrigger>
              <MenuSubmenuPopup aria-label={t(txt.familyModels, { family })}>
                <MenuRadioGroup
                  value={selected.id}
                  onValueChange={(id) => onChange(id)}
                >
                  {choices.map((model) => choiceRow(model, false))}
                </MenuRadioGroup>
              </MenuSubmenuPopup>
            </MenuSubmenu>
          ))}
        {resetLabel && (
          <MenuItem onClick={() => onChange("")}>{resetLabel}</MenuItem>
        )}
        {onConfigure && (
          <MenuItem onClick={onConfigure}>{t(txt.editConfiguration)}</MenuItem>
        )}
        {onCustom && (
          <MenuItem onClick={onCustom}>{t(txt.customModel)}</MenuItem>
        )}
      </MenuPopup>
    </MenuRoot>
  );
  // Like Select's preference variant, rows hold the compact recipe, which
  // bounds the trigger and ellipsizes long model names.
  const control = (
    <div className="colmenis-select" data-variant="compact">
      {menu}
    </div>
  );
  return compact ? (
    control
  ) : (
    <PreferenceRow title={label} subtitle={description} trailing={control} />
  );
}

function EffortMenu({
  model,
  leading,
  mark,
  selected,
  effort,
  onChange,
}: {
  model: ModelChoice;
  leading?: ReactNode;
  mark: boolean;
  selected: boolean;
  effort: string;
  onChange(model: string, effort: string): void;
}) {
  const [levels, setLevels] = useState(model.efforts);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  return (
    <MenuSubmenu
      onOpenChange={(open) => {
        if (!open || levels || loading || !model.loadEfforts) return;
        setLoading(true);
        setError("");
        void model
          .loadEfforts()
          .then(setLevels, (reason) => setError(String(reason)))
          .finally(() => setLoading(false));
      }}
    >
      <MenuSubmenuTrigger role="menuitemradio" aria-checked={selected}>
        {leading}
        <ModelName model={model} label={model.label} mark={mark} />
        {selected && <CheckIcon size={16} aria-hidden="true" />}
      </MenuSubmenuTrigger>
      <MenuSubmenuPopup aria-label={t(txt.effortOf, { model: model.label })}>
        {loading && <MenuItem disabled>{t(txt.loadingLevels)}</MenuItem>}
        {error && <MenuItem disabled>{t(txt.levelsFailed)}</MenuItem>}
        {(!levels?.length || error) && (
          <MenuItem onClick={() => onChange(model.id, "")}>
            {t(txt.useModel)}
          </MenuItem>
        )}
        <MenuRadioGroup
          value={selected ? effort : null}
          onValueChange={(level) => onChange(model.id, level)}
        >
          {(levels ?? []).map((level) => (
            <MenuRadioItem key={level.id} value={level.id} closeOnClick>
              {level.label}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuSubmenuPopup>
    </MenuSubmenu>
  );
}
