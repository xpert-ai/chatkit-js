import type { XpertProjectTypeRef } from '@xpert-ai/xpert-sdk';

import type { CreationType } from './useHostProjectCreation';

function filteredCreationType(
  applicationKey: string,
  projectTypeKey: string,
  scopedTypes: readonly XpertProjectTypeRef[],
  defaultType?: XpertProjectTypeRef,
): XpertProjectTypeRef {
  return applicationKey && applicationKey !== '__unclassified'
    ? {
        applicationKey,
        projectTypeKey:
          projectTypeKey ||
          (scopedTypes.length === 1 ? scopedTypes[0].projectTypeKey : ''),
      }
    : (defaultType ?? {
        applicationKey: 'platform',
        projectTypeKey: 'general',
      });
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
  const matches = (a: XpertProjectTypeRef, b: XpertProjectTypeRef) =>
    a.applicationKey === b.applicationKey &&
    a.projectTypeKey === b.projectTypeKey;
  const allowed = (type: XpertProjectTypeRef) =>
    !createProjectTypes || createProjectTypes.some((ref) => matches(type, ref));
  const creationRef =
    projectType ??
    creationChoice ??
    filteredCreationType(
      applicationKey,
      projectTypeKey,
      scopedTypes,
      defaultType,
    );
  const creationType = types.find((type) => matches(type, creationRef));
  // Legacy SDKs without a catalog can still create directly. A host must advertise the target.
  const available =
    allowed(creationRef) &&
    ((!requireMatch && !types.length) || !!creationType?.available);
  const choices = types.filter(
    (type) =>
      type.binding.kind === 'project' &&
      (!projectType || matches(type, projectType)) &&
      allowed(type),
  );
  return { creationRef, creationType, choices, available };
}
