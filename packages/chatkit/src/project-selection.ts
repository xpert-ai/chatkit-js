/** Explicit user intent for the next conversation; absence retains legacy host behavior. */
export type ProjectSelection =
  | { mode: 'auto-new' }
  | { mode: 'none' }
  | { mode: 'existing'; projectId: string };

export type ProjectCreationType = {
  applicationKey: string;
  projectTypeKey: string;
};

export type ProjectCreationRequest = {
  assistantId: string;
  name: string;
  projectType: ProjectCreationType;
  kind: 'application' | 'general';
  /** Explicit selection from the current application preview. Omit for ordinary creation. */
  xpertIds?: string[];
};

export type ProjectCreationView = { viewKey: string; projectId: string | null };

export type ProjectTeamRequest = {
  assistantId: string;
  projectType: ProjectCreationType;
};

export type ProjectTeamPreview = {
  projectType: ProjectCreationType;
  assistants: { id: string; name: string; requires?: string[] }[];
  roles?: { key: string; title: string; xpertIds: string[] }[];
};

type ProjectTypeLabel = string | Record<string, string | undefined>;

export type ProjectCreationCatalog = {
  items: (ProjectCreationType & {
    title: ProjectTypeLabel;
    applicationTitle: ProjectTypeLabel;
    available: boolean;
    binding: { kind: 'project' } | { kind: 'entity'; providerKey: string };
    creation?: 'application';
  })[];
  defaultProjectType?: ProjectCreationType;
};

/** The shell supplies the source View. A remote component never supplies form data. */
export type HostProjectRequest =
  | { action: 'types'; assistantId: string }
  | ({ action: 'preview' } & ProjectTeamRequest)
  | { action: 'prepareView'; assistantId: string; view: ProjectCreationView }
  | ({ action: 'create'; view?: ProjectCreationView } & ProjectCreationRequest)
  | {
      action: 'open';
      assistantId: string;
      view: ProjectCreationView;
      id: string;
    };

/** Only create may write. Opening a created project can be retried independently. */
export type HostProjectCreation = (request: HostProjectRequest) => Promise<
  | ProjectCreationCatalog
  | ProjectTeamPreview
  | { id: string }
  | { opened: boolean }
  | {
      success: false;
      code:
        | 'forbidden'
        | 'busy'
        | 'context_changed'
        | 'unavailable'
        | 'unknown';
      message?: string;
    }
>;
