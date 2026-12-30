import { BaseMessenger } from "@xpert-ai/chatkit-web-shared"
import type {
  InnerCommands,
  InnerEvents,
  OuterCommands,
  OuterEvents,
} from "@xpert-ai/chatkit-web-shared"

const HostMessenger = BaseMessenger<
  OuterCommands,
  InnerCommands,
  OuterEvents,
  InnerEvents
>

export class ChatFrameMessenger extends HostMessenger {
  readonly canReceiveCommand: (command: string) => boolean

  constructor(
    options: ConstructorParameters<typeof HostMessenger>[0] & {
      canReceiveCommand: (command: string) => boolean
    },
  ) {
    super(options)
    this.canReceiveCommand = options.canReceiveCommand
  }
}
