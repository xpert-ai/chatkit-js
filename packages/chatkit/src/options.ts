import type { ChatKitApprovalsOptions } from './approvals.js';
import type { ClientToolMessageInput } from './interrupt';
import type { ChatKitSlashCommand } from './commands';
import type {
  RuntimeCapabilitiesSelection,
  ThreadGoal,
  ThreadGoalStatus,
} from './message';
import type {
  ToolOutputAttachmentPreview,
  ToolOutputAttachmentPreviewRequest,
} from './tool-output';
import type * as Widgets from './widgets';

export * from './widgets';

export type StartScreenPrompt = {
  label: string;
  icon?: IconName;
} & (
  | { prompt: string; url?: never; viewKey?: never }
  /** Open this address in the Workbench browser instead of composing a message. */
  | { url: string; prompt?: string; viewKey?: never }
  /** Open a Workbench view that is available in the current assistant session. */
  | { viewKey: string; prompt?: never; url?: never }
);

export type HeaderIcon =
  | 'sidebar-left'
  | 'sidebar-right'
  | 'sidebar-open-left'
  | 'sidebar-open-right'
  | 'sidebar-open-left-alt'
  | 'sidebar-open-right-alt'
  | 'sidebar-floating-left'
  | 'sidebar-floating-right'
  | 'sidebar-floating-open-left'
  | 'sidebar-floating-open-right'
  | 'sidebar-collapse-left'
  | 'sidebar-collapse-right'
  | 'collapse-left'
  | 'collapse-right'
  | 'open-left'
  | 'open-right'
  | 'double-chevron-left'
  | 'double-chevron-right'
  | 'home'
  | 'home-alt'
  | 'back-small'
  | 'back-large'
  | 'expand-large'
  | 'collapse-large'
  | 'expand-small'
  | 'collapse-small'
  | 'star'
  | 'star-filled'
  | 'chat-temporary'
  | 'settings-cog'
  | 'grid'
  | 'dots-horizontal'
  | 'dots-vertical'
  | 'dots-horizontal-circle'
  | 'dots-vertical-circle'
  | 'menu'
  | 'menu-inverted'
  | 'hamburger'
  | 'compose'
  | 'light-mode'
  | 'dark-mode'
  | 'close';

export type IconName =
  | 'agent'
  | 'analytics'
  | 'atom'
  | 'batch'
  | 'bolt'
  | 'book-open'
  | 'book-closed'
  | 'bug'
  | 'calendar'
  | 'chart'
  | 'circle-question'
  | 'compass'
  | 'cube'
  | 'globe'
  | 'keys'
  | 'lab'
  | 'images'
  | 'lifesaver'
  | 'lightbulb'
  | 'map-pin'
  | 'name'
  | 'notebook'
  | 'notebook-pencil'
  | 'page-blank'
  | 'profile'
  | 'profile-card'
  | 'search'
  | 'sparkle'
  | 'sparkle-double'
  | 'square-code'
  | 'square-image'
  | 'square-text'
  | 'suitcase'
  | 'write'
  | 'write-alt'
  | 'write-alt2';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ClientTools {}

export type ToolOption = {
  id: string;

  /** Label displayed in the tool menu */
  label: string;

  /** Label displayed in the button when the tool is selected. */
  shortLabel?: string;

  /** Placeholder text to show in the composer input when the tool is selected. */
  placeholderOverride?: string;

  /**
   * Icon displayed next to the tool in the menu.
   */
  icon: IconName;

  /**
   * Whether the tool is pinned to the composer outside of the tool menu.
   *
   * @default false
   */
  pinned?: boolean;
};

export type FileUploadStrategy =
  | { type: 'two_phase' }
  | { type: 'direct'; uploadUrl: string };

/**
 * A structured object representing a referenceable item such as a
 * person, document, or internal business object.
 */
export type Entity = {
  /**
   * Human-readable name shown in tags, sources, previews, etc.
   * e.g. "Harry Potter", "Claim #A-1023", "Q2 Planning Doc"
   */
  title: string;
  id: string;
  /**
   * Optional icon to show when rendering the entity.
   */
  icon?: string;
  /**
   * Whether the entity is interactive can be clicked or previewed.
   */
  interactive?: boolean;
  /**
   * Optional human-readable group name to group entities by.
   * e.g. "People", "Documents"
   */
  group?: string;
  /**
   * Optional metadata that will be proxied to the server if this entity is part of
   * a submitted user message (e.g. in tags) or for client entity callbacks (e.g. for
   * click or preview). This is not directly used in ChatKit.js and can contain
   * arbitrary metadata.
   */
  data?: Record<string, string>;
  // Later: optional entity-specific tag display options (e.g. tag prefix)
};

export type FontObject = {
  family: string;
  src: string;
  weight?: string | number;
  style?: 'normal' | 'italic' | 'oblique';
  display?: 'auto' | 'block' | 'swap' | 'fallback' | 'optional';
  unicodeRange?: string;
};

export type ColorScheme = 'light' | 'dark';

/** Resolved CSS colors, including OKLCH and color-mix(). Resolve host var() references before crossing an iframe. */
export type SurfaceColors = {
  background: string;
  foreground: string;
};

export type AccentColor = {
  primary: string;
  level: 0 | 1 | 2 | 3;
};

export type GrayscaleOptions = {
  hue: number; // 0 - 360 deg
  tint: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  shade?: -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4;
};

export type ModelOption = {
  /** Identifier used when submitting a message. */
  id: string;

  /** Label displayed in the model picker. */
  label: string;

  /** Optional helper text shown with the option. */
  description?: string;

  /** Copilot model provider avatar shown in model picker clients. */
  avatar?: {
    /** Public URL for the provider's small icon. */
    url?: string;

    /** Provider-defined background color used behind transparent icons. */
    background?: string;
  };

  /** When true the option is visible but cannot be selected. */
  disabled?: boolean;

  /** Determines if the model should be the default selected option. */
  default?: boolean;
};

export type FollowUpBehavior = 'queue' | 'steer';

export type ChatKitPetAnimationName =
  | 'idle'
  | 'running-right'
  | 'running-left'
  | 'waving'
  | 'jumping'
  | 'failed'
  | 'waiting'
  | 'running'
  | 'review';

export type ChatKitPetAnimationMode = 'loop' | 'once';

export type ChatKitPetPin =
  | 'top-left'
  | 'top'
  | 'top-right'
  | 'left'
  | 'center'
  | 'right'
  | 'bottom-left'
  | 'bottom'
  | 'bottom-right';

export type ChatKitPetFrameAnimation = {
  row?: number;
  frames?: number;
  frameDurations?: readonly number[];
};

export type ChatKitPetSpriteAtlas = {
  columns?: number;
  rows?: number;
  cellWidth?: number;
  cellHeight?: number;
  animations?: Partial<
    Record<ChatKitPetAnimationName, ChatKitPetFrameAnimation>
  >;
};

export type ChatKitPetCharacter = {
  type: 'sprite-atlas';
  src: string;
  /** v1: 8 × 9; v2: 8 × 11, with 16 directional poses in the final two rows. */
  spriteVersionNumber?: 1 | 2;
  atlas?: ChatKitPetSpriteAtlas;
};

export type ChatKitPetBoundsPadding = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type ChatKitPetPositionOptions = {
  pin?: ChatKitPetPin | null;
  draggable?: boolean;
  scale?: number;
  persist?: boolean;
  boundsPadding?: number | Partial<ChatKitPetBoundsPadding>;
  zIndex?: number;
};

export type ChatKitPetOptions = {
  /** Base URL of the built-in pet directory (containing catalog.json and pet IDs).
   * Defaults to /pets. Accepts HTTPS URLs or root-relative paths; custom character
   * URLs are unaffected. Also applies to Assistant appearance sprites when
   * enabled is false. Host offline assets separately from the UI npm package.
   */
  assetsBaseUrl?: string;
  /** In pet display mode, false collapses the launcher to Show pet. Omit to
   * start visible. Users can close and reopen the launcher. Hosts can persist
   * those actions via `chatkit.pet.launcher.visibility.change`.
   */
  enabled?: boolean;
  character?: ChatKitPetCharacter;
  position?: ChatKitPetPositionOptions;
  behavior?: 'auto' | 'manual';
  ariaLabel?: string;
  imageRendering?: 'auto' | 'pixelated' | 'crisp-edges';
};

export type ChatKitTheme = {
  /**
   * The color scheme to use for the ChatKit UI.
   * @default "light"
   */
  colorScheme?: ColorScheme;

  /**
   * Typography
   */
  typography?: {
    /**
     * Base font size in pixels.
     * @remarks Allowed range: 14-18
     */
    baseSize?: 14 | 15 | 16 | 17 | 18;
    fontSources?: FontObject[];
    fontFamily?: string;
    fontFamilyMono?: string;
  };

  /**
   * Determines the overall roundness of the ChatKit UI
   */
  radius?: 'pill' | 'round' | 'soft' | 'sharp';

  /**
   * Determines the overall spacing of the ChatKit UI
   * @default "normal"
   */
  density?: 'compact' | 'normal' | 'spacious';

  /**
   * Color customization options
   */
  color?: {
    grayscale?: GrayscaleOptions;
    accent?: AccentColor;
    surface?: SurfaceColors;
  };
};

export type ChatKitLayoutOptions = {
  /**
   * Maximum width of the internal chat column on wide screens. The ChatKit root
   * still fills its host container; message content and composer remain centered
   * within this width.
   *
   * Accepts any CSS max-width value, or a number interpreted by React as pixels.
   *
   * @example "960px"
   */
  maxWidth?: number | string;
};

export type ChatKitMessageNavigationOptions = {
  /**
   * Whether to show the message quick navigation rail.
   *
   * @default true
   */
  enabled?: boolean;
};

type CustomApiConfig = {
  /**
   * The URL (relative or absolute) of the ChatKit API. The configured endpoint
   * must conform to the specification defined in the ChatKit SDK documentation.
   * The easiest way to get started is by using the ChatKit SDK which will help
   * you define your integration in a declarative way.
   */
  url: string;

  /**
   * Custom fetch function to use for API requests. This is useful for
   * overriding the default fetch behavior, such as adding custom headers or
   * setting credentials.
   */
  fetch?: typeof fetch;

  /**
   * The domain key that will be used to verify the registered domain
   * for the integration.
   */
  domainKey: string;

  /**
   * How attachments will be uploaded to your server. Required when attachments are enabled.
   */
  uploadStrategy?: FileUploadStrategy;

  /**
   * The base URL for the XpertAI platform hosted API. Used for accessing xpert agents
   * and other platform features.
   */
  apiUrl: string;

  xpertId?: string;
};

type HostedApiConfig = {
  /**
   * Function to get a client token or refresh if the current token is expired.
   * Returning an object also allows ChatKit to send the active organization id
   * as the `organization-id` header on hosted API requests.
   */
  getClientSecret: (
    currentClientSecret: string | null,
  ) => Promise<ChatKitClientSecretResult>;

  /**
   * The base URL for the XpertAI platform hosted API. Used for accessing xpert agents
   * and other platform features.
   */
  apiUrl: string;

  xpertId?: string;

  /** Platform Chat Project used for conversations and workspace files. */
  projectId?: string;
};

export type ChatKitClientSecretObject = {
  secret: string;
  organizationId?: string;
  xpertId?: string;
  assistantId?: string;
};

export type ChatKitClientSecretResult = string | ChatKitClientSecretObject;

export type ChatKitRequestContext = {
  /**
   * Request-scoped runtime env overrides.
   * ChatKit forwards this field to LangGraph as `context.env`.
   */
  env?: Record<string, string>;
  [key: string]: unknown;
};

export type ChatKitRequestOptions<
  TState = Record<string, any>,
  TContext extends ChatKitRequestContext = ChatKitRequestContext,
  TConfig extends Record<string, unknown> = Record<string, unknown>,
> = {
  /**
   * Custom graph state merged into every submitted message request.
   * The active user input is always written into `state.human.input`.
   */
  state?: TState;

  /**
   * Additional stream context merged into every submitted message request.
   *
   * Request-scoped runtime env overrides should be placed in `context.env`.
   * Extend `TContext` with any other request-scoped context fields you need.
   */
  context?: TContext;

  /**
   * Additional LangGraph run config merged into every submitted message request.
   *
   * This is forwarded to the hosted `runs.stream` request as `config`.
   * Use this for LangGraph runtime controls such as tags or configurable values,
   * not request-scoped env overrides.
   */
  config?: TConfig;
};

export type ChatKitGoalCommandStatus = Extract<
  ThreadGoalStatus,
  'active' | 'paused'
>;

export type ChatKitGoalSetResult = {
  threadId: string;
  goal: ThreadGoal;
};

export type ChatKitGoalAdapter = {
  getGoal: (params: {
    threadId: string;
    signal?: AbortSignal;
  }) => Promise<ThreadGoal | null>;
  setGoal: (params: {
    threadId?: string | null;
    assistantId: string;
    projectId?: string | null;
    objective: string;
    runtimeCapabilities?: RuntimeCapabilitiesSelection | null;
    signal?: AbortSignal;
  }) => Promise<ChatKitGoalSetResult>;
  updateGoal: (params: {
    threadId: string;
    objective?: string;
    status?: ChatKitGoalCommandStatus;
    signal?: AbortSignal;
  }) => Promise<ThreadGoal>;
  clearGoal: (params: {
    threadId: string;
    signal?: AbortSignal;
  }) => Promise<ThreadGoal | null>;
};

export type ChatKitWorkbenchClientCommandRequest = {
  /**
   * Browser activation snapshot taken by the ChatKit shell, never from plugin input.
   * Hosts still validate command permissions and payloads; this is not authorization.
   * Absent when an older shell does not provide activation context.
   */
  userActivated?: boolean;
  /** User-clicked persisted resource; hosts resolve its canonical target from message history. */
  resourceCard?: { messageId: string; id: string };
  commandKey: string;
  payload?: unknown;
  hostType: 'agent';
  hostId: string;
  viewKey: string;
};

/** Authenticated host response consumed only by ChatKit, never forwarded to a plugin. */
export type ChatKitWorkbenchNavigationSession = {
  assistantId: string;
  projectId: string | null;
  threadId: string | null;
  conversationId?: string;
  secret: string;
  organizationId?: string;
};

/** Computer shortcuts in the Assistant details dialog. Remote targets use registered View keys. */
export type ChatKitAssistantComputers = {
  cloud?: { viewKey: string };
  /** Host-reported local Shell state; opening emits assistant.computer.open with kind: local. */
  local?: {
    name?: string;
    status:
      | 'loading'
      | 'unavailable'
      | 'disabled'
      | 'ready'
      | 'connected'
      | 'error';
  };
};

/** Public view state owned by a routed embedder. Never carries credentials. */
export type ChatKitWorkbenchNavigation = {
  /** Identifies an explicit request to refocus a view at the same address. */
  requestId?: string;
  projectId: string | null;
  view: {
    viewKey: string;
    /** Apply after authorization and pending edits are saved; omit to preserve the user's layout. */
    layout?: 'split' | 'maximized';
    selectionId?: string;
    parameters?: Record<
      string,
      string | number | boolean | null | (string | number | boolean | null)[]
    >;
  } | null;
};

export type ChatKitWorkbenchOptions = {
  /**
   * Show authorized views, previews and shared history without starting a live chat.
   * getClientSecret must return a project-scoped visitor credential with organizationId.
   */
  publicProjectId?: string;
  /** Public entry URL for resource links. May contain {projectId}; never include secrets or a private thread. */
  linkBaseUrl?: string;
  /**
   * Restore host URL state after the matching runtime scope has been authorized.
   * Omit to use ChatKit's own navigation history; view:null closes the routed View.
   * The embedder must update its authorized API Project scope independently.
   */
  navigation?: ChatKitWorkbenchNavigation;
  /** Persist successful view selections in the host URL. Replayed state does not emit this callback. */
  onNavigationChange?: (
    navigation: ChatKitWorkbenchNavigation,
  ) => void | Promise<void>;
  /** Show sub-agent and external Assistant executions in a native Workbench tab. Enabled by default. */
  externalAssistants?: { enabled?: boolean };
  /**
   * Enables the right-side Xpert Remote Views workbench.
   *
   * @default false
   */
  enabled?: boolean;

  /**
   * @deprecated Views now open from the stacked-tabs button in the chat header.
   * This option is retained for compatibility and no longer renders a view rail.
   */
  viewRail?: { enabled?: boolean };

  /** Stable, non-secret per-user key for local Workbench preferences/history. Change on account switch. */
  preferencesKey?: string;
  /** Optional HTTP(S) search URL containing {query}. Requests occur only on explicit submission. */
  searchUrlTemplate?: string;

  /** Native side chat branched from the current thread. Disabled by default. */
  sideChat?: {
    enabled?: boolean;
  };

  /**
   * Handles manifest-declared client commands that are not implemented by
   * ChatKit itself.
   * For assistant.conversation/project navigation, resolve and authorize the
   * requested resource on the server, then return
   * `{ success: true, session: ChatKitWorkbenchNavigationSession }`.
   * ChatKit switches its runtime scope and uses the same callback to refresh
   * this scoped session. Credentials are stripped from the remote-view reply.
   * Hosts that perform navigation themselves may return
   * `{ success: true, status: 'opened' }` without a session.
   */
  onClientCommand?: (
    request: ChatKitWorkbenchClientCommandRequest,
  ) => unknown | Promise<unknown>;
};

export type ChatKitMcpAppsOptions = {
  /**
   * URL of the host-owned MCP Apps sandbox proxy page. Web hosts must serve
   * this page from an origin different from the ChatKit frame.
   */
  sandboxProxyUrl?: string;

  /**
   * Host-approved dedicated domains. Exact hostnames and leading-wildcard
   * entries such as `*.mcp-apps.example.com` are supported. A resource's
   * `ui.domain` is never used unless it matches this list or the configured
   * proxy URL hostname exactly.
   */
  allowedDomains?: string[];
};

/** Rendering policy only; never changes messages, execution or model context. */
export type ChatKitMessagePresentationOptions = {
  /** Defaults to the existing transcript presentation. */
  mode?: 'transcript' | 'bubbles';
  /** Collapse the process before the final answer. Only applies to transcript. */
  collapseProcess?: boolean;
};

export type ChatKitOptions = {
  /** Public multi-member conversation. Authenticate through a ChatKit session scoped to this conversation. */
  group?: { id: string };

  /**
   * ChatKit iframe URL for web component integrations.
   */
  frameUrl?: string;

  /**
   * Controls how the ChatKit web component is presented.
   * - `chat`: render the ChatKit iframe in the host layout.
   * - `pet`: render only the pet launcher until the user clicks the pet.
   *
   * @default "chat"
   */
  displayMode?: 'chat' | 'pet';

  api: CustomApiConfig | HostedApiConfig;

  /**
   * Default request values that should be injected into every user message sent
   * from this ChatKit instance.
   */
  request?: ChatKitRequestOptions;

  /**
   * Optional persistent goal adapter used by runtime `/goal` commands.
   * When omitted, ChatKit may use a platform-specific default adapter if the
   * active client exposes one.
   */
  goal?: ChatKitGoalAdapter;

  /**
   * Compact thread summary surface, including the Workbench side-chat list.
   * Enabled by default when Workbench side chats are available; otherwise opt-in.
   * Set enabled to false to explicitly hide the summary surface.
   */
  taskSummary?: {
    enabled?: boolean;
  };

  /**
   * Locale override for ChatKit UI. If not provided, the browser's locale
   * will be used. If the locale is not supported, will fall back to English.
   *
   * @default navigator.language
   */
  locale?: SupportedLocale;

  /**
   * Visual appearance configuration options for ChatKit.
   * * @default "light"
   */
  theme?: ColorScheme | ChatKitTheme;

  /**
   * Layout configuration for the ChatKit UI.
   */
  layout?: ChatKitLayoutOptions;

  /**
   * Message list quick navigation controls.
   */
  messageNavigation?: ChatKitMessageNavigationOptions;

  /** Message presentation only; never changes stored messages or model context. */
  messagePresentation?: ChatKitMessagePresentationOptions;

  /**
   * Optional Xpert Remote Views workbench.
   *
   * @default disabled
   */
  workbench?: ChatKitWorkbenchOptions;

  /**
   * MCP Apps web-host isolation. When omitted or invalid, ChatKit retains the
   * credential-isolated opaque-origin iframe fallback.
   */
  mcpApps?: ChatKitMcpAppsOptions;

  /**
   * Optional animated pet companion rendered by the ChatKit web component over
   * the host page viewport.
   * Passing `true` enables the default built-in pet.
   * Explicit `false` disables pets and local pet controls in chat mode,
   * overriding saved user preferences. In pet display mode, omitting pet shows
   * the launcher by default and false collapses it to the Show pet button.
   *
   * @default false
   */
  pet?: boolean | ChatKitPetOptions;

  /** Realtime voice controls in the assistant's appearance panel. */
  realtimeVoice?: import('./realtime-voice').RealtimeVoiceOptions;

  /**
   * The ID of the thread to show when ChatKit is mounted or opened for the first time.
   * Passing `null` will show the new thread view.
   *
   * @default null
   */
  initialThread?: null | string;

  /**
   * Host navigation identity. Change this to start an isolated UI/credential
   * session in the existing iframe (including navigation within one Assistant).
   * Keep it stable for theme, locale and other presentation updates.
   */
  sessionKey?: string;

  /** Generic approval placement and host decision callbacks. */
  approvals?: ChatKitApprovalsOptions;

  /**
   * A map of handlers for the client tools configured on your server. The keys
   * are the names of the client tools, and the values are functions that
   * will be called when the client tool is invoked. The object (or promise) returned
   * from the function will be sent back to the server as the result of the client
   * tool invocation.
   */
  onClientTool?: ({
    name,
    params,
    id,
    tool_call_id,
  }: {
    name: string;
    params: Record<string, unknown>;
    id?: string;
    tool_call_id?: string;
  }) => Promise<ClientToolMessageInput> | ClientToolMessageInput;

  /**
   * Resolves private, immutable tool-output attachments for display.
   *
   * The handler should authorize the current user, pin the requested Artifact
   * version, and return a short-lived preview URL. ChatKit never persists the
   * returned URL and calls the handler again after expiry or page reload.
   */
  toolOutputAttachments?: {
    onRequestPreview: (
      request: ToolOutputAttachmentPreviewRequest,
    ) => Promise<ToolOutputAttachmentPreview> | ToolOutputAttachmentPreview;
  };

  /**
   * Whether to show the header in ChatKit. A configuration object can be
   * provided to customize the header.
   */
  header?: {
    enabled?: boolean;
    /** Inline avatar, title, and status block. Hidden by default; separate from the centered character. */
    identity?: {
      /** Show the identity block when the centered character is not displayed. Defaults to false. */
      enabled?: boolean;
    };
    /** Center the published Assistant character in bubble mode. Defaults to true. */
    character?: {
      enabled?: boolean;
      /** Shows customization actions, emitted as the assistant.customize public effect. */
      customizable?: boolean;
      computers?: ChatKitAssistantComputers;
      /** Honor an explicit reduced-animation preference in addition to the OS setting. */
      reducedMotion?: boolean;
    };
    /** Enable native Electron dragging/OS double-click behavior on unused chat and Workbench header space. Defaults to false. */
    windowDrag?: boolean;

    /**
     * Configuration for header title display, which defaults to showing thread titles.
     */
    title?: {
      /**
       * @default true
       */
      enabled?: boolean;
      /**
       * Static text to show in the header title area. When not provided, the
       * title of the current thread will be shown instead.
       */
      text?: string;
    };

    /**
     * Configuration for an additional custom button on the left side of the header.
     */
    leftAction?: {
      icon: HeaderIcon;
      onClick: () => void;
    };
    /**
     * Configuration for an additional custom button on the right side of the header.
     */
    rightAction?: {
      icon: HeaderIcon;
      onClick: () => void;
    };
  };

  history?: {
    enabled?: boolean;
    showDelete?: boolean;
    showRename?: boolean;
  };

  startScreen?: {
    /**
     * The greeting text in the new thread view.
     *
     * @default "What can I help with today?"
     */
    greeting?: string;

    /**
     * A list of starter prompts to show when in the new thread view.
     */
    prompts?: StartScreenPrompt[];

    /**
     * Show starter prompts as cards below the greeting or a compact text list
     * directly below the composer.
     * @default "cards"
     */
    promptsLayout?: 'cards' | 'list';
  };

  threadItemActions?: {
    /** Show Branch in new chat when the server advertises a saved assistant boundary. Defaults to true. */
    branch?: boolean;
    /**
     * Whether or not to show the response feedback buttons (thumbs up / thumbs
     * down) in the response view. When the user clicks on one of the buttons, the
     * feedback will be sent to your server where you can handle it.
     * @default false
     */
    feedback?: boolean;
    /**
     * Whether or not to show the retry button in the response view.
     * When the user retries a message, server events will be sent to handle
     * removing thread items and begin generation.
     * @default false
     */
    retry?: boolean;
    /**
     * Whether or not to show the share button in the response view.
     * When the user clicks on one of the buttons, the "message.share" event
     * will be emitted with the shared content, item ids, and thread id.
     * @default false
     */
    share?: boolean;
  };

  composer?: {
    /**
     * The placeholder text to show in the composer input.
     * @default "Message the AI"
     */
    placeholder?: string;

    attachments?: {
      /**
       * Whether file attachments are enabled in the composer.
       *
       * @default false
       */
      enabled: boolean;

      /**
       * The maximum size of an attachment in bytes.
       *
       * @default 100 * 1024 * 1024 (100MB)
       */
      maxSize?: number;

      /**
       * The maximum number of attachments that can be sent in a single message.
       *
       * @default 10
       */
      maxCount?: number;

      /**
       *
       * The MIME types and extensions that are accepted for file uploads,
       * similar to [`showOpenFilePicker`]. When not specified, all MIME types
       * and extensions are accepted.
       *
       * [`showOpenFilePicker`]:
       * https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker#accept
       */
      accept?: Record<string, string[]>;
    };

    /**
     * Project selector backed by the Xpert hosted API.
     * Disabled by default and ignored by custom APIs.
     */
    projects?: {
      enabled?: boolean;
      /** Initial conversation intent. Binding a running conversation does not change this option. */
      selection?: import('./project-selection').ProjectSelection;
      /** Offer automatic creation on first send when the Assistant supports it. */
      autoNewEnabled?: boolean;
      /** Describe applications that create only after a setup App is confirmed. */
      autoNewMode?: 'on-send' | 'after-confirmation';
      /** Hide the no-Project choice for Assistants requiring a Project workspace. */
      allowNone?: boolean;

      /**
       * Allow the user to request Project creation from the selector.
       * Defaults to true when Project selection is enabled. Set this to false
       * when the host only supports selecting existing Projects.
       */
      createEnabled?: boolean;

      /**
       * Show the configured Project as a fixed composer scope instead of a
       * selector. Intended for Project-owned workbenches where the host pins
       * every conversation to one Project.
       */
      locked?: boolean;

      /** Human-readable label for a locked Project scope. */
      label?: string;
    };

    /** Unified conversation resource selector for plugins, middleware and experts. */
    resources?: {
      enabled?: boolean;
      /** Opens the host's workspace Connector flow. Never returns credentials to ChatKit. */
      onConnect?: import('./runtime-resources.js').WorkspaceConnectorConnectHandler;
    };

    /**
     * Conversation-level Connector bindings for the current Xpert or Project.
     * Disabled by default and ignored by custom APIs.
     *
     * @deprecated Prefer `composer.resources` for unified resource selection.
     * Retained for compatibility; this option still controls native Connector
     * capabilities until their migration to `composer.resources` is complete.
     */
    connectors?: {
      enabled?: boolean;
    };

    /**
     * When provided a list of tool options, the user will be able to select a tool
     * from a menu in the composer.
     */
    tools?: ToolOption[];

    /** A list of models that users can choose from before sending a message. */
    models?: ModelOption[];

    /**
     * Slash commands shown when users type `/` at the start of the composer.
     * Command names should not include the leading slash.
     */
    slashCommands?: ChatKitSlashCommand[];
  };

  /**
   * Disclaimer text to display below the composer. Supports links with markdown formatting.
   */
  disclaimer?: {
    text: string;
    highContrast?: boolean;
  };

  entities?: {
    /**
     * Returns a list of entities for the input query.
     * Powers tag autocomplete within the composer.
     */
    onTagSearch?: (query: string) => Promise<Entity[]>;
    onClick?: (entity: Entity) => void;
    onRequestPreview?: (
      entity: Entity,
    ) => Promise<{ preview: Widgets.BasicRoot | null }>;
  };

  widgets?: {
    onAction?: (
      action: { type: string; payload?: Record<string, unknown> },
      widgetItem: { id: string; widget: Widgets.Card | Widgets.ListView },
    ) => Promise<void>;
  };
};

/**
 * All locales for which there is an actual translation file.
 */
export type TranslatedLocale =
  | 'am'
  | 'ar'
  | 'bg-BG'
  | 'bn-BD'
  | 'bs-BA'
  | 'ca-ES'
  | 'cs-CZ'
  | 'da-DK'
  | 'de-DE'
  | 'el-GR'
  | 'es-419'
  | 'es-ES'
  | 'et-EE'
  | 'fi-FI'
  | 'fr-CA'
  | 'fr-FR'
  | 'gu-IN'
  | 'hi-IN'
  | 'hr-HR'
  | 'hu-HU'
  | 'hy-AM'
  | 'id-ID'
  | 'is-IS'
  | 'it-IT'
  | 'ja-JP'
  | 'ka-GE'
  | 'kk'
  | 'kn-IN'
  | 'ko-KR'
  | 'lt'
  | 'lv-LV'
  | 'mk-MK'
  | 'ml'
  | 'mn'
  | 'mr-IN'
  | 'ms-MY'
  | 'my-MM'
  | 'nb-NO'
  | 'nl-NL'
  | 'pa'
  | 'pl-PL'
  | 'pt-BR'
  | 'pt-PT'
  | 'ro-RO'
  | 'ru-RU'
  | 'sk-SK'
  | 'sl-SI'
  | 'so-SO'
  | 'sq-AL'
  | 'sr-RS'
  | 'sv-SE'
  | 'sw-TZ'
  | 'ta-IN'
  | 'te-IN'
  | 'th-TH'
  | 'tl'
  | 'tr-TR'
  | 'uk-UA'
  | 'ur'
  | 'vi-VN'
  | 'zh-CN'
  | 'zh-HK'
  | 'zh-TW';

/**
 * All locales that are accepted by ChatKit without falling back to English.
 * Includes language codes that are resolved by ChatKit to a translated locale.
 */
export type SupportedLocale =
  | TranslatedLocale
  | 'bg'
  | 'bn'
  | 'bs'
  | 'ca'
  | 'cs'
  | 'da'
  | 'de'
  | 'el'
  | 'es'
  | 'et'
  | 'fi'
  | 'fr'
  | 'gu'
  | 'hi'
  | 'hr'
  | 'hu'
  | 'hy'
  | 'id'
  | 'is'
  | 'it'
  | 'ja'
  | 'ka'
  | 'kn'
  | 'ko'
  | 'lv'
  | 'mk'
  | 'mr'
  | 'ms'
  | 'my'
  | 'nb'
  | 'nl'
  | 'pl'
  | 'pt'
  | 'ro'
  | 'ru'
  | 'sk'
  | 'sl'
  | 'so'
  | 'sq'
  | 'sr'
  | 'sv'
  | 'sw'
  | 'ta'
  | 'te'
  | 'th'
  | 'tr'
  | 'uk'
  | 'vi'
  | 'zh'
  | 'zh-Hans'
  | 'zh-CN'
  | 'zh-Hant'
  | 'en';

export interface ChatKitElementEventMap {
  'chatkit.error': CustomEvent<{ error: Error }>;
  'chatkit.response.start': CustomEvent<void>;
  'chatkit.response.end': CustomEvent<void>;
  'chatkit.thread.change': CustomEvent<{ threadId: string | null }>;
  'chatkit.project.change': CustomEvent<{
    projectId: string | null;
    selection?: import('./project-selection').ProjectSelection;
  }>;
  'chatkit.connectors.change': CustomEvent<{ connectorBindingIds: string[] }>;
  'chatkit.pet.launcher.visibility.change': CustomEvent<{ visible: boolean }>;
  'chatkit.log': CustomEvent<{
    name: string;
    data?: Record<string, unknown>;
  }>;
}
