/**
 * A Peruvian mobile number: nine digits starting with 9, maybe grouped by spaces, dots or dashes.
 * The same rule as the app, written without lookbehind so older Safari still parses it.
 */
const MOBILE_NUMBER = /(?:^|\D)9(?:[\s.-]?\d){8}(?!\d)/;

/** Whether a message carries a phone number, so the chat can say what stays behind outside UPC-X. */
export function mentionsPhone(text: string): boolean {
  return MOBILE_NUMBER.test(text);
}
