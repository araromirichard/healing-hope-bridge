import { db } from "./db";

export type Message = {
  personId?: string;
  /** Phone number or email address. */
  recipient: string;
  template: "signup-confirmation" | "reminder" | "thank-you" | "next-outreach";
  body: string;
};

type Channel = { name: string; send(message: Message): Promise<void> };

// No SMS, WhatsApp or email provider has been chosen yet. Until one is added
// here, messages are recorded in MessageLog with status "not-sent" so the team
// can see what would have gone out. Swapping in a provider needs no change
// anywhere else.
const logOnly: Channel = { name: "log", async send() {} };

function channel(): Channel {
  return logOnly;
}

/** Sends (or records) a message. Never throws: a failed message must not lose a sign-up. */
export async function sendMessage(message: Message): Promise<void> {
  const via = channel();
  let status = via === logOnly ? "not-sent" : "sent";
  try {
    await via.send(message);
  } catch (error) {
    status = "failed";
    console.error(`Message ${message.template} failed`, error);
  }
  try {
    await db.messageLog.create({
      data: { personId: message.personId, channel: via.name, template: message.template, recipient: message.recipient, body: message.body, status },
    });
  } catch (error) {
    console.error("Could not write message log", error);
  }
}
