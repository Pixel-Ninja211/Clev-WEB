/** Posts to one Discord channel through its webhook. */
const WEBHOOK = /^https:\/\/(ptb\.|canary\.)?discord(app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;

export async function sendDiscord(webhook: string, message: string) {
  const url = webhook.trim();
  if (!url) throw new Error('Discord is not set up. Paste a channel webhook URL in Settings.');
  if (!WEBHOOK.test(url)) throw new Error('That Discord webhook URL does not look right. Copy it again into Settings.');
  if (!window.confirm(`Send this to Discord?\n\n${message}`)) throw new Error('The user cancelled the message.');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // Never ping @everyone, roles or people.
    body: JSON.stringify({ content: message.slice(0, 2000), allowed_mentions: { parse: [] } }),
  });
  if (!res.ok) throw new Error(`Discord error ${res.status}.`);
}
