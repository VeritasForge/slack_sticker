import { App } from '@slack/bolt';
import { createDependencies } from './composition-root';

const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  appToken: process.env.SLACK_APP_TOKEN,
  socketMode: true,
});

const deps = createDependencies(app.client);

// Handlers will be wired in Task 14

(async () => {
  await app.start();
  console.log('Sticker Bot is running!');
})();
