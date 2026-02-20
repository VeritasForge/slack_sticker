import type { App } from '@slack/bolt';
import type { AppDependencies } from '../../composition-root';

const STICKER_PATTERN = /^!([a-z0-9_]+)$/;

export function registerMessageHandler(app: App, deps: AppDependencies): void {
  app.message(STICKER_PATTERN, async ({ message, context }) => {
    // Ignore edited, deleted, or other subtypes
    if ('subtype' in message && message.subtype) return;

    const match = context.matches as RegExpMatchArray | undefined;
    if (!match?.[1]) return;

    const stickerName = match[1];
    const channel = message.channel;

    try {
      await deps.sendSticker.execute({ name: stickerName, channel });
    } catch (error: unknown) {
      // Silently ignore to avoid spamming the channel with errors for random !text messages
      console.error(`Failed to send sticker "${stickerName}":`, error);
    }
  });
}
