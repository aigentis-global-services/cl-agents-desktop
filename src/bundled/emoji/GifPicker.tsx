import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { SearchField } from "../../shared/design-system/ui/SearchField";
import { Button } from "../../shared/design-system/ui/Button";
import { fetchKlipyGifs, type KlipyGif } from "../../features/relay/gifs";
import { searchable, useDebounced } from "../../shared/search-debounce";
import "../../shared/design-system/styles/scrollbars.css";
import styles from "./Emoji.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    search: { id: "emoji.searchGifs", defaultMessage: "Search GIFs" },
    retryAvail: {
      id: "emoji.retryGifAvailability",
      defaultMessage: "Retry GIF availability",
    },
    loading: { id: "emoji.loadingGifs", defaultMessage: "Loading GIFs" },
    tryAgain: { id: "emoji.tryAgain", defaultMessage: "Try again" },
    choose: { id: "emoji.chooseGif", defaultMessage: "Choose {title}" },
    none: { id: "emoji.noGifs", defaultMessage: "No GIFs found." },
  }),
);

const LOADING_TILES = [
  "tall-a",
  "short-a",
  "short-b",
  "tall-b",
  "tall-c",
  "short-c",
  "short-d",
  "tall-d",
] as const;

export function GifPicker({
  community,
  enabled = true,
  unavailable,
  retryDiscovery,
  initialQuery,
  onQueryChange,
  select,
  search = fetchKlipyGifs,
}: {
  community: string;
  enabled?: boolean;
  unavailable?: string | undefined;
  retryDiscovery?: (() => void) | undefined;
  search?: typeof fetchKlipyGifs;
  initialQuery: string;
  onQueryChange(query: string): void;
  select(gif: KlipyGif): void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [gifs, setGifs] = useState<KlipyGif[]>();
  const [error, setError] = useState<string>();
  const [attempt, retry] = useState(0);
  const unavailableId = useId();
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    input.current?.focus();
  }, []);
  // The provider is external, so typing waits longer than relay search.
  const settled = useDebounced(query.trim(), 500);
  // Text too short to search shows the unsearched GIFs.
  const debouncedQuery = searchable(settled) ? settled : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt explicitly retries the same request.
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setError(undefined);
    setGifs(undefined);
    void search(community, debouncedQuery, controller.signal).then(
      setGifs,
      (reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : String(reason));
      },
    );
    return () => controller.abort();
  }, [community, debouncedQuery, attempt, search, enabled]);

  return (
    <div className={styles.gifPicker}>
      <div className={styles.gifSearch}>
        <SearchField
          variant="capsule"
          inputRef={input}
          aria-describedby={unavailable ? unavailableId : undefined}
          label={activeIntl().formatMessage(messages.search)}
          placeholder={activeIntl().formatMessage(messages.search)}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          value={query}
          onValueChange={(value) => {
            setQuery(value);
            onQueryChange(value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
        />
      </div>
      <div className={`${styles.gifResults} colmenis-thin-scrollbar`}>
        {unavailable ? (
          <div
            className={styles.gifEmpty}
            role={retryDiscovery ? "alert" : "status"}
          >
            <p id={unavailableId}>{unavailable}</p>
            {retryDiscovery && (
              <Button
                type="button"
                onClick={() => {
                  input.current?.focus();
                  retryDiscovery();
                }}
              >
                {activeIntl().formatMessage(messages.retryAvail)}
              </Button>
            )}
          </div>
        ) : !gifs && !error ? (
          <div
            className={styles.gifLoading}
            role="status"
            aria-label={activeIntl().formatMessage(messages.loading)}
          >
            {LOADING_TILES.map((tile) => (
              <span key={tile} />
            ))}
          </div>
        ) : error ? (
          <div className={styles.gifEmpty} role="alert">
            <p>{error}</p>
            <Button
              type="button"
              onClick={() => {
                input.current?.focus();
                retry(attempt + 1);
              }}
            >
              {activeIntl().formatMessage(messages.tryAgain)}
            </Button>
          </div>
        ) : gifs?.length ? (
          <div className={styles.gifGrid} data-testid="klipy-gif-grid">
            {gifs.map((gif) => (
              <button
                key={`${gif.id}-${gif.slug}`}
                type="button"
                aria-label={activeIntl().formatMessage(messages.choose, {
                  title: gif.title,
                })}
                title={gif.title}
                onClick={() => select(gif)}
              >
                <img
                  src={gif.preview.url}
                  alt={gif.title}
                  width={gif.preview.width}
                  height={gif.preview.height}
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        ) : (
          <div className={styles.gifEmpty}>
            {activeIntl().formatMessage(messages.none)}
          </div>
        )}
      </div>
      <div className={styles.gifAttribution}>Powered by KLIPY</div>
    </div>
  );
}
