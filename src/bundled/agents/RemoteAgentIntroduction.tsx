import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { defineMessage, defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";
import { AvatarCropFrame } from "../../features/profiles/AvatarCrop";
import { useAvatarPreview } from "../../features/profiles/use-avatar-preview";
import { BuilderlabLogoIcon } from "../../shared/design-system/icons";
import type { AvatarSelection } from "./AgentAvatarPicker";
import { AgentPortrait } from "./AgentCard";
import styles from "./AgentCreate.module.css";
import { EmojiSwap } from "./EmojiSwap";

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const endings = [
  defineMessage({
    id: "agentCreation.intro.ending1",
    defaultMessage: "So… what are we getting into?",
  }),
  defineMessage({
    id: "agentCreation.intro.ending2",
    defaultMessage: "Got a weird idea? I’m listening.",
  }),
  defineMessage({
    id: "agentCreation.intro.ending3",
    defaultMessage: "Big plans? Tiny question? Hit me.",
  }),
  defineMessage({
    id: "agentCreation.intro.ending4",
    defaultMessage: "What’s our first side quest?",
  }),
  defineMessage({
    id: "agentCreation.intro.ending5",
    defaultMessage: "I’m new here. What should I know?",
  }),
  defineMessage({
    id: "agentCreation.intro.ending6",
    defaultMessage: "Tell me your most ‘hear me out’ idea.",
  }),
  defineMessage({
    id: "agentCreation.intro.ending7",
    defaultMessage: "Your next rabbit hole has a plus-one.",
  }),
  defineMessage({
    id: "agentCreation.intro.ending8",
    defaultMessage: "You bring the half-baked idea. We’ll figure out the rest.",
  }),
  defineMessage({
    id: "agentCreation.intro.ending9",
    defaultMessage: "Go on, I’m all ears. Metaphorically.",
  }),
  defineMessage({
    id: "agentCreation.intro.ending10",
    defaultMessage: "All right. What’s the plot?",
  }),
] as const;

const messages = plain(
  defineMessages({
    hello: {
      id: "agentCreation.intro.hello",
      defaultMessage: "Hi, I’m {name}.",
    },
    hostedBy: {
      id: "agentCreation.intro.hostedBy",
      defaultMessage:
        "Since I’m a remote agent hosted by {provider}, I’m always ready for you.",
    },
    otherComputer: {
      id: "agentCreation.intro.otherComputer",
      defaultMessage: "I work on another computer.",
    },
    phone: {
      id: "agentCreation.intro.phone",
      defaultMessage:
        "You can chat with me from your phone, even when this computer is off.",
    },
    availability: {
      id: "agentCreation.intro.availability",
      defaultMessage:
        "My availability and file access depend on that computer’s setup.",
    },
    noFiles: {
      id: "agentCreation.intro.noFiles",
      defaultMessage: "I just won’t be able to open files on this computer.",
    },
    avatar: {
      id: "agentCreation.intro.avatar",
      defaultMessage: "{name}’s avatar",
    },
  }),
);
/** Stands for the provider's logo and name in the sentence, so a translation
 * can place it where its grammar needs. */
const PROVIDER_MARK = "\u0001";

export function RemoteAgentIntroduction({
  name,
  avatar,
  community,
  builderlab,
}: {
  name: string;
  avatar: AvatarSelection;
  community?: string | undefined;
  builderlab: boolean;
}) {
  const intl = activeIntl();
  const [ending] = useState(() => Math.floor(Math.random() * endings.length));
  const finish = intl.formatMessage(endings[ending] ?? endings[0]);
  // The picture is still the original upload; the crop is painted on save.
  // If it fails to load, the portrait's own fallback and retries take over.
  const [unframed, setUnframed] = useState(false);
  const crop = avatar.kind === "image" && !unframed ? avatar.crop : undefined;
  const framed = useAvatarPreview(
    crop && avatar.kind === "image" ? avatar.picture : "",
    community,
    "small",
  );
  const hello = intl.formatMessage(messages.hello, { name });
  const [opening = "", ready = ""] = builderlab
    ? intl
        .formatMessage(messages.hostedBy, { provider: PROVIDER_MARK })
        .split(PROVIDER_MARK)
    : [intl.formatMessage(messages.otherComputer), ""];
  const provider = builderlab ? "Builderlab" : "";
  const online = builderlab
    ? `${intl.formatMessage(messages.phone)} `
    : intl.formatMessage(messages.availability);
  const files = builderlab ? intl.formatMessage(messages.noFiles) : "";
  const openingStart = hello.length;
  const providerStart = openingStart + opening.length;
  const readyStart = providerStart + provider.length;
  const onlineStart = readyStart + ready.length;
  const filesStart = onlineStart + online.length;
  const finishStart = filesStart + files.length;
  const reducedMotion = useReducedMotion();
  const entrance = (at: number) => ({
    initial: { opacity: 0, filter: "blur(0.5px)", scale: 1.05 },
    animate: { opacity: 1, filter: "blur(0px)", scale: 1 },
    transition: {
      duration: 0.18,
      delay: 0.56 + at * 0.0107,
      ease: "easeOut" as const,
    },
  });
  const text = (value: string, start: number, animate: boolean) => {
    if (!animate) return value;
    let offset = start;
    return value.split(/(\s+)/).map((word) => {
      const at = offset;
      offset += word.length;
      if (!word.trim()) return word;
      // Keep words together while each glyph has its own transform box.
      return (
        <span key={at} className={styles.remoteSpeechWord}>
          {Array.from(graphemes.segment(word), ({ segment }, index) => (
            <motion.span
              // biome-ignore lint/suspicious/noArrayIndexKey: immutable prose has a stable character order.
              key={at + index}
              className={styles.remoteSpeechCharacter}
              {...entrance(at + index)}
            >
              {segment}
            </motion.span>
          ))}
        </span>
      );
    });
  };
  const logo = <BuilderlabLogoIcon size="1em" aria-hidden="true" />;
  const copy = (animate: boolean) => (
    <>
      <p>{text(hello, 0, animate)}</p>
      <p>
        {text(opening, openingStart, animate)}
        {builderlab && (
          <span className={`${styles.remoteProvider} text-label-sm`}>
            {animate ? (
              <motion.span
                className={`${styles.remoteSpeechCharacter} ${styles.remoteProviderLogo}`}
                {...entrance(providerStart)}
              >
                {logo}
              </motion.span>
            ) : (
              <span className={styles.remoteProviderLogo}>{logo}</span>
            )}
            {text(provider, providerStart, animate)}
          </span>
        )}
        {text(ready, readyStart, animate)}
      </p>
      <p>
        {text(online, onlineStart, animate)}
        {text(files, filesStart, animate)}
      </p>
      <p>{text(finish, finishStart, animate)}</p>
    </>
  );

  return (
    <div className={styles.remoteIntroduction}>
      <motion.div
        className={`${styles.remoteSpeech} text-body`}
        initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{
          duration: reducedMotion ? 0 : 0.24,
          delay: reducedMotion ? 0 : 0.28,
          ease: "easeOut",
        }}
      >
        {/* AT gets the full disclosure once, without per-character announcements. */}
        <div className={reducedMotion ? styles.remoteSpeechCopy : "sr-only"}>
          {copy(false)}
        </div>
        {!reducedMotion && (
          <div className={styles.remoteSpeechCopy} aria-hidden="true">
            {/* Every glyph is laid out from the start; only its paint animates. */}
            {copy(true)}
          </div>
        )}
      </motion.div>
      <motion.div
        className={styles.remotePortrait}
        role="img"
        aria-label={intl.formatMessage(messages.avatar, { name })}
        initial={reducedMotion ? false : { opacity: 0, scale: 0.75 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.28, ease: "easeOut" }}
      >
        {avatar.kind === "emoji" ? (
          <div
            data-avatar-shape="squircle"
            className={styles.remoteEmoji}
            style={{ backgroundColor: avatar.color }}
          >
            <EmojiSwap
              emoji={avatar.emoji}
              crop={avatar.crop}
              animate={false}
            />
          </div>
        ) : crop && framed ? (
          <AvatarCropFrame
            src={framed}
            shape="squircle"
            crop={crop}
            onError={() => setUnframed(true)}
          />
        ) : (
          <AgentPortrait
            agent={{ name, picture: avatar.picture }}
            community={community}
          />
        )}
      </motion.div>
    </div>
  );
}
