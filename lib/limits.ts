// Simple abuse limits. The server actions check these so users get a friendly
// message. The database also enforces them as a second line of defence.

export const MAX_ITEMS_PER_DAY = 10;
export const MAX_MESSAGES_PER_MINUTE = 30;

export const ITEM_POST_LIMIT_MESSAGE =
  "You can post up to 10 items in 24 hours. Please try again later.";

export const MESSAGE_RATE_LIMIT_MESSAGE =
  "You're sending messages too fast. Please wait a minute and try again.";
