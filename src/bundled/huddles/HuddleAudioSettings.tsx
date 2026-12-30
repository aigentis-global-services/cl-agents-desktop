import type { AudioSettingsState } from "../../features/huddle/audio-settings";
import { GearIcon } from "../../shared/design-system/icons";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { Select } from "../../shared/design-system/ui/Select";
import {
  PopoverRoot,
  PopoverTrigger,
  PopoverPopup,
  PopoverTitle,
} from "../../shared/design-system/ui/Popover";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    audio: { id: "huddles.audioSettings", defaultMessage: "Audio settings" },
    mic: { id: "huddles.microphone", defaultMessage: "Microphone" },
    speakers: { id: "huddles.speakers", defaultMessage: "Speakers" },
    systemSpeakers: {
      id: "huddles.systemSpeakers",
      defaultMessage: "Uses your system’s selected speakers.",
    },
    default: { id: "huddles.systemDefault", defaultMessage: "System default" },
    unavailable: {
      id: "huddles.unavailableDevice",
      defaultMessage: "Unavailable device",
    },
    switching: {
      id: "huddles.switchingDevice",
      defaultMessage: "Switching device…",
    },
    notAvailable: {
      id: "huddles.audioNotAvailable",
      defaultMessage: "Audio settings aren’t available for this call.",
    },
  }),
);

export function HuddleAudioSettings({
  state,
  compact = false,
  quiet = false,
  refresh,
  select,
}: {
  state: AudioSettingsState | undefined;
  compact?: boolean;
  quiet?: boolean;
  refresh(): void;
  select(kind: "input" | "output", id: string): void;
}) {
  return (
    <PopoverRoot
      onOpenChange={(open) => {
        if (open) refresh();
      }}
    >
      <PopoverTrigger
        render={
          <IconButton
            size={compact ? "toolbar" : "large"}
            shape={compact ? "control" : "round"}
            variant={compact || quiet ? "ghost" : "subtle"}
            aria-label={activeIntl().formatMessage(messages.audio)}
            title={activeIntl().formatMessage(messages.audio)}
            icon={
              <GearIcon
                size={compact ? 16 : 22}
                className={quiet ? "text-secondary" : undefined}
              />
            }
          />
        }
      />
      <PopoverPopup align="start" size="compact">
        <div className="flex flex-col gap-3">
          <PopoverTitle>
            {activeIntl().formatMessage(messages.audio)}
          </PopoverTitle>
          {state ? (
            <>
              {(["input", "output"] as const).map((kind) => {
                const devices = kind === "input" ? state.inputs : state.outputs;
                const selected = state[kind];
                const unavailable =
                  selected && !devices.some((device) => device.id === selected);
                return (
                  <Select
                    key={kind}
                    label={
                      kind === "input"
                        ? activeIntl().formatMessage(messages.mic)
                        : activeIntl().formatMessage(messages.speakers)
                    }
                    variant="field"
                    value={selected}
                    readOnly={state.busy}
                    disabled={kind === "output" && !state.outputSupported}
                    description={
                      kind === "output" && !state.outputSupported
                        ? activeIntl().formatMessage(messages.systemSpeakers)
                        : undefined
                    }
                    groups={[
                      {
                        label: "",
                        options: [
                          {
                            value: "",
                            label: activeIntl().formatMessage(messages.default),
                          },
                          ...devices.map((device) => ({
                            value: device.id,
                            label: device.label,
                          })),
                          ...(unavailable
                            ? [
                                {
                                  value: selected,
                                  label: activeIntl().formatMessage(
                                    messages.unavailable,
                                  ),
                                  disabled: true,
                                },
                              ]
                            : []),
                        ],
                      },
                    ]}
                    onValueChange={(id) => select(kind, id)}
                  />
                );
              })}
              {state.busy && (
                <p role="status" className="text-caption text-secondary">
                  {activeIntl().formatMessage(messages.switching)}
                </p>
              )}
              {state.error && (
                <p role="alert" className="text-caption text-secondary">
                  {state.error}
                </p>
              )}
            </>
          ) : (
            <p role="status" className="text-body-sm text-secondary">
              {activeIntl().formatMessage(messages.notAvailable)}
            </p>
          )}
        </div>
      </PopoverPopup>
    </PopoverRoot>
  );
}
