import { App } from '@slack/bolt';
import { createDependencies } from './composition-root';
import { registerCommandHandlers } from './presentation/handlers/sticker-command-handler';
import { registerMessageHandler } from './presentation/handlers/sticker-message-handler';
import { registerActionHandlers } from './presentation/handlers/sticker-action-handler';

const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  appToken: process.env.SLACK_APP_TOKEN,
  socketMode: true,
});

const deps = createDependencies(app.client);

registerCommandHandlers(app, deps);
registerMessageHandler(app, deps);
registerActionHandlers(app, deps);

(async () => {
  await app.start();
  console.log('Sticker Bot is running!');
})();
