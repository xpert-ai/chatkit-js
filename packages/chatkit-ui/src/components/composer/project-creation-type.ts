import type { XpertProjectTypeRef } from '@xpert-ai/xpert-sdk';

import type { XpertProjectTypeSummary as CreationType } from '@xpert-ai/xpert-sdk';

function implicitCreationType(
  choices: readonly CreationType[],
): XpertProjectTypeRef {
  const general = { applicationKey: 'platform', projectTypeKey: 'general' };
  // The type picker is inside the form. Keep General when possible, otherwise
  // let the user open the form with the first available project type.
  const available = choices.filter((type) => type.available);
  if (!available.length || available.some((type) => matches(type, general))) {
    return general;
  }
  const { applicationKey, projectTypeKey } = available[0];
  return { applicationKey, projectTypeKey };
}

function matches(a: XpertProjectTypeRef, b: XpertProjectTypeRef) {
  return (
    a.applicationKey === b.applicationKey &&
    a.projectTypeKey === b.projectTypeKey
  );
}

function filteredCreationType(
  applicationKey: string,
  projectTypeKey: string,
  scopedTypes: readonly XpertProjectTypeRef[],
): XpertProjectTypeRef | undefined {
  if (!applicationKey || applicationKey === '__unclassified') return;
  return {
    applicationKey,
    projectTypeKey:
      projectTypeKey ||
      (scopedTypes.length === 1 ? scopedTypes[0].projectTypeKey : ''),
  };
}

export function projectCreationChoices({
  applicationKey,
  projectTypeKey,
  scopedTypes,
  defaultType,
  projectType,
  creationChoice,
  types = [],
  requireMatch,
  createProjectTypes,
}: {
  applicationKey: string;
  projectTypeKey: string;
  scopedTypes: readonly XpertProjectTypeRef[];
  defaultType?: XpertProjectTypeRef;
  projectType?: XpertProjectTypeRef;
  creationChoice?: XpertProjectTypeRef;
  types?: CreationType[];
  requireMatch: boolean;
  createProjectTypes?: readonly XpertProjectTypeRef[];
}) {
  const allowed = (type: XpertProjectTypeRef) =>
    !createProjectTypes || createProjectTypes.some((ref) => matches(type, ref));
  const choices = types.filter(
    (type) =>
      type.binding.kind === 'project' &&
      (!projectType || matches(type, projectType)) &&
      allowed(type),
  );
  const creationRef =
    projectType ??
    creationChoice ??
    filteredCreationType(applicationKey, projectTypeKey, scopedTypes) ??
    defaultType ??
    implicitCreationType(requireMatch && !applicationKey ? choices : []);
  const creationType = types.find((type) => matches(type, creationRef));
  // Legacy SDKs without a catalog can still create directly. A scoped catalog must advertise the target.
  const available =
    allowed(creationRef) &&
    ((!requireMatch && !types.length) || !!creationType?.available);
  return { creationRef, creationType, choices, available };
}
