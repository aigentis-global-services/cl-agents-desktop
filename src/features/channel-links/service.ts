import { Service, type Context } from "@deepseek-ai/cordis";
import type { ComponentType } from "react";
import {
  createContributions,
  type Contribution,
} from "../../plugins/contributions";

/** A channel of another community the account takes part in through a link. */
export type SharedChannel = Readonly<{
  linkId: string;
  /** The host community (`https://host`) and where to join it. */
  communityUrl: string;
  relayUrl: string;
  channelId: string;
  channelName: string;
  communityName: string;
  organizationName: string;
}>;

export type RequestLinkProps = Readonly<{
  /** The community (`https://host`) and channel to share. */
  communityUrl: string;
  channelId: string;
  channelName: string;
  onClose(): void;
}>;

/**
 * A plugin's way of sharing channels with other communities. The host shows
 * the entry points; the plugin owns the server that keeps the links.
 */
export type ChannelLinkSource = Readonly<{
  id: string;
  subscribe(listener: () => void): () => void;
  /** False until the plugin's server says it serves channel links. */
  available(): boolean;
  /** The dialog that asks another community to join a channel. */
  RequestLink: ComponentType<RequestLinkProps>;
  /** Linked channels of other communities; the same array until it changes. */
  shared(): readonly SharedChannel[];
  /** Offers to join a community the app does not hold yet. */
  join(relayUrl: string): void;
  /** Reads who is from a partner organization in a linked channel. */
  loadParticipants(communityUrl: string, channelId: string): void;
  /** Partner people by key to their organization; the same map until it
   * changes. */
  participants(
    communityUrl: string,
    channelId: string,
  ): ReadonlyMap<string, string>;
}>;
export type RegisteredChannelLinkSource = Contribution<ChannelLinkSource>;

export class ChannelLinksService extends Service {
  private readonly sources;
  constructor(ctx: Context) {
    super(ctx, "channelLinks");
    this.sources = createContributions<ChannelLinkSource>(ctx);
  }
  snapshot = () => this.sources.snapshot();
  subscribe = (listener: () => void) => this.sources.subscribe(listener);
  register(source: ChannelLinkSource) {
    if (
      !source ||
      !/^[a-z0-9][a-z0-9._-]*$/.test(source.id) ||
      typeof source.available !== "function" ||
      typeof source.subscribe !== "function" ||
      !source.RequestLink
    )
      throw new Error("A channel link source needs an id and its dialog");
    return this.sources.register(this.ctx, source);
  }
}
declare module "@deepseek-ai/cordis" {
  interface Context {
    channelLinks?: ChannelLinksService;
  }
}
