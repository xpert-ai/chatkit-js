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

/** Interactive host operations. A Project credential cannot create siblings. */
export type HostProjectCreation = {
  /** The host supplies choices only when the session cannot read the type catalog. */
  listTypes: (request: { assistantId: string }) => Promise<{
    items: (ProjectCreationType & {
      title: ProjectTypeLabel;
      applicationTitle: ProjectTypeLabel;
      available: boolean;
      binding: { kind: 'project' } | { kind: 'entity'; providerKey: string };
      creation?: 'application';
    })[];
    defaultProjectType?: ProjectCreationType;
  }>;
  /** Offer selectable experts for the chosen application without creating a project. */
  previewTeam?: (request: ProjectTeamRequest) => Promise<ProjectTeamPreview>;
  /** Reauthorize against the signed-in account. Never trust a caller-supplied expert list. */
  create: (request: ProjectCreationRequest) => Promise<{ id: string }>;
};
