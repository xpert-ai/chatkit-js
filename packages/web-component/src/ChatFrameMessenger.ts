import { BaseMessenger, allowsReadOnlyCommand } from "@xpert-ai/chatkit-web-shared"
import type {
  InnerCommands,
  InnerEvents,
  OuterCommands,
  OuterEvents,
} from "@xpert-ai/chatkit-web-shared"

export class ChatFrameMessenger extends BaseMessenger<
  OuterCommands,
  InnerCommands,
  OuterEvents,
  InnerEvents
> {
  readOnly = false

  canReceiveCommand(command: string) {
    return !this.readOnly || allowsReadOnlyCommand("host", command)
  }
}
