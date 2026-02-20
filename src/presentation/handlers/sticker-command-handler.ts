import type { App } from '@slack/bolt';
import type { AppDependencies } from '../../composition-root';

export function registerCommandHandlers(app: App, deps: AppDependencies): void {
  app.command('/sticker', async ({ command, ack, client }) => {
    await ack();

    const [subcommand, ...args] = command.text.trim().split(/\s+/);
    const userId = command.user_id;
    const channelId = command.channel_id;
    const triggerId = command.trigger_id;

    try {
      switch (subcommand) {
        case 'register':
          await client.views.open({
            trigger_id: triggerId,
            view: {
              type: 'modal',
              callback_id: 'register_sticker_modal',
              title: { type: 'plain_text', text: 'Register Sticker' },
              submit: { type: 'plain_text', text: 'Register' },
              blocks: [
                {
                  type: 'input',
                  block_id: 'sticker_name_block',
                  label: { type: 'plain_text', text: 'Sticker Name' },
                  element: {
                    type: 'plain_text_input',
                    action_id: 'sticker_name',
                    placeholder: { type: 'plain_text', text: 'e.g., happy_cat' },
                  },
                },
                {
                  type: 'input',
                  block_id: 'sticker_image_block',
                  label: { type: 'plain_text', text: 'Sticker Image' },
                  element: {
                    type: 'file_input',
                    action_id: 'sticker_image',
                    filetypes: ['png', 'jpg', 'jpeg', 'gif', 'webp'],
                    max_files: 1,
                  },
                },
              ],
              private_metadata: channelId,
            },
          });
          break;

        case 'search': {
          const query = args.join(' ');
          if (!query) {
            await client.chat.postEphemeral({
              channel: channelId,
              user: userId,
              text: 'Usage: `/sticker search <query>`',
            });
            return;
          }
          const results = deps.searchStickers.execute({ query });
          if (results.length === 0) {
            await client.chat.postEphemeral({
              channel: channelId,
              user: userId,
              text: `No stickers found matching "${query}".`,
            });
            return;
          }
          await client.chat.postEphemeral({
            channel: channelId,
            user: userId,
            blocks: results.map((r) => ({
              type: 'section' as const,
              text: { type: 'mrkdwn' as const, text: `*${r.name}*` },
              accessory: {
                type: 'button' as const,
                text: { type: 'plain_text' as const, text: 'Send' },
                action_id: `send_sticker_${r.name}`,
                value: JSON.stringify({ name: r.name, channel: channelId }),
              },
            })),
            text: `Found ${results.length} sticker(s) matching "${query}"`,
          });
          break;
        }

        case 'list': {
          const all = deps.listStickers.execute();
          if (all.length === 0) {
            await client.chat.postEphemeral({
              channel: channelId,
              user: userId,
              text: 'No stickers registered yet.',
            });
            return;
          }
          const stickerList = all.map((s) => `\u2022 \`${s.name}\``).join('\n');
          await client.chat.postEphemeral({
            channel: channelId,
            user: userId,
            text: `*Registered stickers (${all.length}):*\n${stickerList}`,
          });
          break;
        }

        case 'delete': {
          const name = args[0];
          if (!name) {
            await client.chat.postEphemeral({
              channel: channelId,
              user: userId,
              text: 'Usage: `/sticker delete <name>`',
            });
            return;
          }
          await client.chat.postEphemeral({
            channel: channelId,
            user: userId,
            blocks: [
              {
                type: 'section',
                text: { type: 'mrkdwn', text: `Delete sticker *${name}*?` },
                accessory: {
                  type: 'button',
                  text: { type: 'plain_text', text: 'Delete' },
                  style: 'danger',
                  action_id: 'confirm_delete',
                  value: name,
                },
              },
            ],
            text: `Delete sticker "${name}"?`,
          });
          break;
        }

        case 'edit': {
          const currentName = args[0];
          if (!currentName) {
            await client.chat.postEphemeral({
              channel: channelId,
              user: userId,
              text: 'Usage: `/sticker edit <name>`',
            });
            return;
          }
          await client.views.open({
            trigger_id: triggerId,
            view: {
              type: 'modal',
              callback_id: 'edit_sticker_modal',
              title: { type: 'plain_text', text: 'Edit Sticker' },
              submit: { type: 'plain_text', text: 'Save' },
              blocks: [
                {
                  type: 'input',
                  block_id: 'new_name_block',
                  label: { type: 'plain_text', text: 'New Name' },
                  element: {
                    type: 'plain_text_input',
                    action_id: 'new_name',
                    initial_value: currentName,
                  },
                },
              ],
              private_metadata: JSON.stringify({ currentName, channelId }),
            },
          });
          break;
        }

        case 'help':
        default:
          await client.chat.postEphemeral({
            channel: channelId,
            user: userId,
            text: [
              '*Sticker Bot Commands:*',
              '\u2022 `/sticker register` \u2014 Register a new sticker',
              '\u2022 `/sticker search <query>` \u2014 Search stickers by name',
              '\u2022 `/sticker list` \u2014 List all stickers',
              '\u2022 `/sticker delete <name>` \u2014 Delete a sticker',
              '\u2022 `/sticker edit <name>` \u2014 Rename a sticker',
              '\u2022 `/sticker help` \u2014 Show this help',
              '',
              '*Send a sticker:* Type `!sticker_name` in any channel',
            ].join('\n'),
          });
          break;
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'An unexpected error occurred.';
      await client.chat.postEphemeral({
        channel: channelId,
        user: userId,
        text: `:warning: ${message}`,
      });
    }
  });
}
