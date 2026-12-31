import { useState } from "react";
import { Button } from "../../../shared/design-system/ui/Button";
import { Checkbox } from "../../../shared/design-system/ui/Checkbox";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import { Select } from "../../../shared/design-system/ui/Select";
import { activeIntl } from "../../../i18n/intl";
import { commonText } from "../admin/common-text";
import { ErrorLine } from "../admin/parts";
import { useIdempotencyKey, useSubmit } from "../admin/use-submit";
import type { ChannelLinksClient } from "./client";
import { linkText } from "./text";

export type LinkableChannel = Readonly<{ id: string; name: string }>;

/** A pasted community address as the bare host the server names it by. */
export const communityHostOf = (address: string) =>
  address
    .trim()
    .replace(/^[a-z]+:\/\//i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();

export const failureText = (error: unknown) =>
  error instanceof Error && error.message ? error.message : undefined;

/** Asks another community to join a channel of this one. */
export function RequestLinkDialog({
  client,
  hostCommunityId,
  communityName,
  channel,
  channels,
  mayAllowKnowledge,
  onClose,
  onSent,
}: {
  client: ChannelLinksClient;
  hostCommunityId: string;
  communityName: string;
  /** The channel being shared; without it the person picks one. */
  channel?: LinkableChannel | undefined;
  /** The community's channels, where the app knows them. */
  channels?: readonly LinkableChannel[] | undefined;
  /** Only a host approver may allow community knowledge. */
  mayAllowKnowledge: boolean;
  onClose(): void;
  onSent(): void;
}) {
  const intl = activeIntl();
  const [picked, setPicked] = useState("");
  const [partner, setPartner] = useState("");
  const [knowledge, setKnowledge] = useState(false);
  const { pending, error, run } = useSubmit();
  const idempotency = useIdempotencyKey();
  const channelId = channel?.id ?? picked.trim();
  const host = communityHostOf(partner);
  const send = async () => {
    const sent = await run(async (signal) => {
      const body = {
        hostCommunityId,
        channelId,
        partnerCommunityHost: host,
        allowCommunityKnowledge: mayAllowKnowledge && knowledge,
      };
      await client.request(
        { ...body, idempotencyKey: await idempotency.keyFor(body) },
        signal,
      );
    });
    if (sent) {
      idempotency.forget();
      onSent();
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      preventClose={pending}
      title={intl.formatMessage(linkText.requestTitle)}
      description={intl.formatMessage(linkText.requestDescription)}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(commonText.cancel)}
          </Button>
          <Button
            variant="prominent"
            loading={pending}
            disabled={!channelId || !host}
            onClick={() => void send()}
          >
            {intl.formatMessage(linkText.send)}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {channel ? (
          <p className="m-0 text-body-sm">#{channel.name}</p>
        ) : channels ? (
          <Select
            variant="field"
            label={intl.formatMessage(linkText.requestChannel)}
            placeholder={intl.formatMessage(linkText.chooseChannel)}
            value={picked}
            onValueChange={setPicked}
            groups={[
              {
                label: "",
                options: channels.map((item) => ({
                  value: item.id,
                  label: `#${item.name}`,
                })),
              },
            ]}
          />
        ) : (
          <Field
            label={intl.formatMessage(linkText.requestChannelId)}
            description={intl.formatMessage(linkText.requestChannelIdHint, {
              community: communityName,
            })}
          >
            <Input
              autoComplete="off"
              spellCheck={false}
              value={picked}
              onValueChange={setPicked}
            />
          </Field>
        )}
        <Field
          label={intl.formatMessage(linkText.partnerHost)}
          description={intl.formatMessage(linkText.partnerHostHint)}
        >
          <Input
            autoComplete="off"
            spellCheck={false}
            value={partner}
            onValueChange={setPartner}
          />
        </Field>
        {mayAllowKnowledge && (
          <Checkbox
            label={intl.formatMessage(linkText.allowKnowledge)}
            checked={knowledge}
            onCheckedChange={(checked) => setKnowledge(checked)}
          />
        )}
        {knowledge && (
          <p role="note" className="m-0 text-body-sm text-secondary">
            {intl.formatMessage(linkText.knowledgeWarning)}
          </p>
        )}
        {error !== undefined && (
          <ErrorLine error={error} message={failureText(error)} />
        )}
      </div>
    </Dialog>
  );
}
