import type { App, ViewSubmitAction } from '@slack/bolt';
import type { AppDependencies } from '../../composition-root';

export function registerActionHandlers(app: App, deps: AppDependencies): void {
  // Handle "Send" button from search results
  app.action(/^send_sticker_/, async ({ action, ack }) => {
    await ack();
    if (action.type !== 'button') return;

    const { name, channel } = JSON.parse(action.value ?? '{}') as {
      name: string;
      channel: string;
    };

    try {
      await deps.sendSticker.execute({ name, channel });
    } catch (error: unknown) {
      console.error('Failed to send sticker from action:', error);
    }
  });

  // Handle "Delete" confirmation button
  app.action('confirm_delete', async ({ action, ack, body, client }) => {
    await ack();
    if (action.type !== 'button') return;

    const name = action.value;
    const userId = body.user.id;
    const channelId = 'channel' in body ? body.channel?.id : undefined;

    try {
      await deps.deleteSticker.execute({ name: name ?? '' });
      if (channelId) {
        await client.chat.postEphemeral({
          channel: channelId,
          user: userId,
          text: `Sticker "${name}" deleted.`,
        });
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to delete sticker.';
      if (channelId) {
        await client.chat.postEphemeral({
          channel: channelId,
          user: userId,
          text: `:warning: ${message}`,
        });
      }
    }
  });

  // Handle register modal submission
  app.view('register_sticker_modal', async ({ view, ack, client, body }) => {
    const nameValue = view.state.values.sticker_name_block?.sticker_name?.value;
    const fileInput = view.state.values.sticker_image_block?.sticker_image;
    const channelId = view.private_metadata;
    const userId = (body as ViewSubmitAction).user.id;

    if (!nameValue || !fileInput?.files || fileInput.files.length === 0) {
      await ack({
        response_action: 'errors',
        errors: {
          ...(nameValue ? {} : { sticker_name_block: 'Name is required' }),
          ...(!fileInput?.files?.length ? { sticker_image_block: 'Image is required' } : {}),
        },
      });
      return;
    }

    await ack();

    try {
      const file = fileInput.files[0]!;
      const fileUrl = file.url_private_download;

      if (!fileUrl) {
        throw new Error('Could not get file download URL');
      }

      const response = await fetch(fileUrl, {
        headers: { Authorization: `Bearer ${process.env.SLACK_BOT_TOKEN}` },
      });
      const buffer = Buffer.from(await response.arrayBuffer());

      await deps.registerSticker.execute({
        name: nameValue,
        buffer,
        mimeType: file.mimetype ?? 'image/png',
        fileSize: file.size ?? buffer.length,
        createdBy: userId,
      });

      await client.chat.postEphemeral({
        channel: channelId,
        user: userId,
        text: `Sticker "${nameValue}" registered successfully!`,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to register sticker.';
      await client.chat.postEphemeral({
        channel: channelId,
        user: userId,
        text: `:warning: ${message}`,
      });
    }
  });

  // Handle edit modal submission
  app.view('edit_sticker_modal', async ({ view, ack, client, body }) => {
    const newName = view.state.values.new_name_block?.new_name?.value;
    const { currentName, channelId } = JSON.parse(view.private_metadata) as {
      currentName: string;
      channelId: string;
    };
    const userId = (body as ViewSubmitAction).user.id;

    if (!newName) {
      await ack({
        response_action: 'errors',
        errors: { new_name_block: 'Name is required' },
      });
      return;
    }

    await ack();

    try {
      await deps.editSticker.execute({ currentName, newName });
      await client.chat.postEphemeral({
        channel: channelId,
        user: userId,
        text: `Sticker renamed from "${currentName}" to "${newName}".`,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to edit sticker.';
      await client.chat.postEphemeral({
        channel: channelId,
        user: userId,
        text: `:warning: ${message}`,
      });
    }
  });
}
