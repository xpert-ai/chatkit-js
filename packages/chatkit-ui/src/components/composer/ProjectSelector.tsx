import { ProjectCreateForm } from './ProjectCreateForm';
import { SELECTOR_SEARCH_CLASS } from './selector-styles';
import { resolveLocalizedText } from '../../i18n/localized-text';
import * as React from 'react';
import { ProjectSetupNotice, type SetupNotice } from './ProjectSetupNotice';
import type { ProjectSelectorProps } from './project-selector-types';
export type { ProjectSelectorProps } from './project-selector-types';
import {
  Check,
  ChevronDown,
  Folder,
  FolderLock,
  LoaderCircle,
  Plus,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import type {
  Client,
  XpertProject,
  XpertProjectTypeRef,
  XpertProjectTypeSummary,
} from '@xpert-ai/xpert-sdk';

import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';
import {
  cn,
  getMenuItemRoundedClass,
  getPanelRoundedClass,
} from '../../lib/utils';
import { useTheme } from '../../providers/Theme';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Separator } from '../ui/separator';
import { groupProjects } from './project-groups';
import { ProjectFilterButton } from './ProjectFilterButton';
import { ProjectListViewport } from './ProjectListViewport';
import { ProjectManagementMenu } from './ProjectManagementMenu';

const PROJECT_PAGE_SIZE = 20;

export function ProjectSelector({
  modal = false,
  client,
  xpertId,
  activeProjectId,
  selection,
  autoNewEnabled = false,
  autoNewMode = 'on-send',
  allowNone = true,
  disabled = false,
  ready = true,
  locked = false,
  label,
  onAvailabilityChange,
  onProjectChange,
  onProjectCreate,
  createEnabled = false,
  onProjectTypeCreate,
  createProjectTypes,
  projectType,
  groupProjectUsage,
  discoveryAction,
  management,
  triggerRef,
  onCloseAutoFocus,
}: ProjectSelectorProps) {
  const { t, i18n } = useChatkitTranslation();
  const { theme } = useTheme();
  const [notice, setNotice] = React.useState<SetupNotice>();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [createMode, setCreateMode] = React.useState(false);
  const [creationChoice, setCreationChoice] =
    React.useState<XpertProjectTypeRef>();
  const [newProjectName, setNewProjectName] = React.useState('');
  const [creating, setCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState(false);
  const createRequest = React.useRef<AbortController | null>(null);
  React.useEffect(() => {
    setCreating(false);
    setCreateError(false);
    setCreationChoice(undefined);
    setCreateMode(false);
    return () => {
      createRequest.current?.abort();
      createRequest.current = null;
    };
  }, [client, xpertId]);

  const [projects, setProjects] = React.useState<XpertProject[]>([]);
  const [types, setTypes] = React.useState<XpertProjectTypeSummary[]>([]);
  const [defaultType, setDefaultType] = React.useState<
    XpertProjectTypeRef | undefined
  >();
  const [applicationKey, setApplicationKey] = React.useState('');
  const [projectTypeKey, setProjectTypeKey] = React.useState('');
  const [skip, setSkip] = React.useState(0);
  const [total, setTotal] = React.useState(0);
  const [nextSkip, setNextSkip] = React.useState<number | null>(null);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const [hasDiscoveredProjects, setHasDiscoveredProjects] =
    React.useState(false);
  const [retry, setRetry] = React.useState(0);
  const [view, setView] = React.useState<'grouped' | 'recent'>('grouped');
  const [showFilters, setShowFilters] = React.useState(false);
  const [catalogReady, setCatalogReady] = React.useState(false);
  const [catalogFailed, setCatalogFailed] = React.useState(false);
  const [resolvedProject, setResolvedProject] = React.useState<{
    client: Client;
    id: string;
    name: string;
  } | null>(null);
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [loadedFor, setLoadedFor] = React.useState<{
    client: Client;
    xpertId: string;
  } | null>(null);
  const panelRoundedClass = getPanelRoundedClass(theme.radius);
  const menuItemRoundedClass = getMenuItemRoundedClass(theme.radius);

  const activeLabel =
    resolvedProject?.client === client && resolvedProject.id === activeProjectId
      ? resolvedProject.name
      : label;
  const lockedProjectLabel =
    label?.trim() || activeLabel || activeProjectId || undefined;

  React.useEffect(() => {
    if (disabled || locked) setOpen(false);
  }, [disabled, locked]);

  React.useEffect(() => {
    // Retain data for filter changes, but never carry choices into another client or Assistant scope.
    setProjects([]);
    setLoadedFor(null);
    setTotal(0);
    setNextSkip(null);
    setHasDiscoveredProjects(false);
    setTypes([]);
    setDefaultType(undefined);
    setApplicationKey(projectType?.applicationKey ?? '');
    setProjectTypeKey(projectType?.projectTypeKey ?? '');
    setSkip(0);
    setCatalogReady(false);
    setCatalogFailed(false);
    if (!ready) return;
    if (!client || !xpertId || locked) {
      setCatalogReady(true);
      return;
    }
    const controller = new AbortController();
    // Older hosts may still expose only the unclassified Project list.
    if (!client.projects?.types) {
      setCatalogReady(true);
      return;
    }
    client.projects
      .types({ xpertId, signal: controller.signal })
      .then((catalog) => {
        if (controller.signal.aborted) return;
        setTypes(catalog.items);
        setDefaultType(catalog.defaultProjectType);
        setApplicationKey(
          projectType?.applicationKey ??
            catalog.defaultProjectType?.applicationKey ??
            '',
        );
        setProjectTypeKey(
          projectType?.projectTypeKey ??
            catalog.defaultProjectType?.projectTypeKey ??
            '',
        );
        setCatalogReady(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCatalogFailed(true);
        }
      });
    return () => controller.abort();
  }, [
    client,
    xpertId,
    locked,
    ready,
    projectType?.applicationKey,
    projectType?.projectTypeKey,
  ]);

  React.useEffect(() => {
    if (
      !ready ||
      !activeProjectId ||
      !client?.projects?.get ||
      (locked && label?.trim())
    ) {
      return;
    }
    const controller = new AbortController();
    client.projects
      .get(activeProjectId, { signal: controller.signal })
      .then((project) => {
        if (!controller.signal.aborted && project.id === activeProjectId) {
          setResolvedProject({ client, id: project.id, name: project.name });
        }
      })
      // Keep the id fallback if the name is temporarily unavailable.
      .catch(() => undefined);
    return () => controller.abort();
  }, [client, activeProjectId, label, locked, ready]);

  React.useEffect(() => {
    if (locked) {
      setProjects([]);
      setLoadFailed(false);
      setLoadedFor(null);
      setRefreshing(false);
      return;
    }
    if (!ready || !client || !xpertId || !catalogReady) {
      setProjects([]);
      setLoadFailed(false);
      setLoadedFor(null);
      setRefreshing(false);
      return;
    }

    const projectsClient = client.projects;
    if (!projectsClient || typeof projectsClient.list !== 'function') {
      console.warn(
        '[Chat] Project discovery is unavailable in the installed SDK.',
      );
      setProjects([]);
      setLoadFailed(true);
      setLoadedFor({ client, xpertId });
      return;
    }

    const controller = new AbortController();
    setLoadFailed(false);
    setLoadingMore(skip > 0);
    // Keep the mounted list and its dimensions until the next response replaces it atomically.
    setRefreshing(skip === 0);

    const timer = setTimeout(
      () =>
        projectsClient
          .list({
            xpertId,
            ...(groupProjectUsage ? { groupProjectUsage } : {}),
            status: 'active',
            skip,
            take: PROJECT_PAGE_SIZE,
            signal: controller.signal,
            ...(query.trim() ? { search: query.trim() } : {}),
            ...(applicationKey && applicationKey !== '__unclassified'
              ? { applicationKey }
              : {}),
            ...(projectTypeKey ? { projectTypeKey } : {}),
            ...(applicationKey === '__unclassified'
              ? { unclassified: true }
              : {}),
          })
          .then((result) => {
            if (controller.signal.aborted) return;
            setProjects((previous) =>
              skip === 0
                ? result.items
                : Array.from(
                    new Map(
                      [...previous, ...result.items].map((project) => [
                        project.id,
                        project,
                      ]),
                    ).values(),
                  ),
            );
            setTotal(result.total);
            const offset = skip + result.items.length;
            setNextSkip(
              result.items.length > 0 && offset < result.total ? offset : null,
            );
            setLoadingMore(false);
            setRefreshing(false);
            if (result.items.length > 0) setHasDiscoveredProjects(true);
            setLoadedFor({ client, xpertId });
          })
          .catch((loadError) => {
            if (controller.signal.aborted) return;
            console.warn('[Chat] Failed to load projects:', loadError);
            setLoadingMore(false);
            setRefreshing(false);
            setLoadFailed(true);
            setLoadedFor({ client, xpertId });
          }),
      query.trim() ? 200 : 0,
    );

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    client,
    locked,
    xpertId,
    catalogReady,
    ready,
    query,
    applicationKey,
    projectTypeKey,
    groupProjectUsage,
    skip,
    retry,
  ]);

  const activeProject = React.useMemo(
    () => projects.find((project) => project.id === activeProjectId) ?? null,
    [activeProjectId, projects],
  );

  const groups = React.useMemo(
    () =>
      groupProjects(
        projects,
        types,
        i18n.language,
        t('composer.projects.unclassified'),
      ),
    [projects, types, i18n.language, t],
  );
  const applications = Array.from(
    new Map(types.map((type) => [type.applicationKey, type.applicationTitle])),
  );
  const localized = (text: XpertProjectTypeSummary['title']) =>
    resolveLocalizedText(text, i18n.language) ?? '';
  const scopedTypes = types.filter(
    (type) => type.applicationKey === applicationKey,
  );
  const filteredCreationRef =
    applicationKey && applicationKey !== '__unclassified'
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
  const creationRef = projectType ?? creationChoice ?? filteredCreationRef;
  const creationType = types.find(
    (type) =>
      type.applicationKey === creationRef.applicationKey &&
      type.projectTypeKey === creationRef.projectTypeKey,
  );
  const canCreate =
    catalogReady &&
    !catalogFailed &&
    (!createProjectTypes ||
      createProjectTypes.some(
        (type) =>
          type.applicationKey === creationRef.applicationKey &&
          type.projectTypeKey === creationRef.projectTypeKey,
      )) &&
    (types.length === 0 || Boolean(creationType?.available)) &&
    (creationType?.binding.kind === 'entity'
      ? Boolean(onProjectTypeCreate)
      : Boolean(onProjectCreate || (createEnabled && client && xpertId)));
  const hasAvailableProjects = locked
    ? Boolean(activeProjectId)
    : loadedFor?.client === client &&
      loadedFor.xpertId === xpertId &&
      hasDiscoveredProjects;
  const projectRailAvailable =
    autoNewEnabled ||
    hasAvailableProjects ||
    Boolean(onProjectCreate || createEnabled) ||
    types.length > 0 ||
    Boolean(activeProjectId) ||
    Boolean(management);
  const isLoadingProjects =
    !locked &&
    Boolean(client && xpertId) &&
    loadedFor === null &&
    !loadFailed &&
    !catalogFailed;

  React.useEffect(() => {
    onAvailabilityChange?.(projectRailAvailable);
  }, [onAvailabilityChange, projectRailAvailable]);

  /** Reset only the type scope; the user's search and selected Project remain intact. */
  const clearTypeFilter = () => {
    if (projectType) return;
    setApplicationKey('');
    setProjectTypeKey('');
    setSkip(0);
  };
  const staleProjects = refreshing || (loadFailed && skip === 0);

  const renderProject = (project: XpertProject) => (
    <button
      key={project.id}
      type="button"
      data-slot="composer-project-item"
      title={project.name}
      disabled={disabled || staleProjects}
      className={cn(
        'relative flex w-full cursor-default select-none items-center gap-3 px-1.5 py-1 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground',
        menuItemRoundedClass,
        project.id === activeProjectId && 'bg-accent text-accent-foreground',
      )}
      onClick={() => {
        if (disabled || staleProjects) return;
        if (project.id !== activeProjectId) onProjectChange?.(project.id);
        setOpen(false);
      }}
    >
      <span className="min-w-0 flex-1 truncate font-normal">
        {project.name}
      </span>
      {project.id === activeProjectId ? (
        <Check className="size-4 shrink-0" />
      ) : null}
    </button>
  );

  if (locked && management) {
    return (
      <ProjectManagementMenu
        label={lockedProjectLabel}
        management={management}
        disabled={disabled || !client || !xpertId}
        triggerRef={triggerRef}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    );
  }

  if (locked && activeProjectId && !management) {
    return (
      <div
        data-slot="composer-project-rail"
        className="flex h-10 min-w-0 items-center px-1"
      >
        <div
          data-slot="composer-project-locked"
          className="inline-flex h-5 max-w-full items-center gap-1.5 rounded-chat-item px-2 text-sm text-muted-foreground"
          title={lockedProjectLabel}
        >
          <FolderLock className="size-3.5 shrink-0" />
          <span className="truncate">{lockedProjectLabel}</span>
        </div>
      </div>
    );
  }

  if (!projectRailAvailable) return null;

  return (
    <div
      data-slot="composer-project-rail"
      className="flex h-10 min-w-0 items-center px-1"
    >
      <Popover
        modal={modal}
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) {
            setQuery('');
            setSkip(0);
            setCreateMode(false);
            setNewProjectName('');
          }
        }}
      >
        <PopoverTrigger asChild>
          <button
            ref={triggerRef}
            type="button"
            disabled={disabled || !client || !xpertId}
            className="inline-flex h-5 max-w-full items-center gap-1.5 rounded-chat-item px-2 text-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            aria-label={t('composer.projects.select')}
          >
            <Folder className="size-3.5 shrink-0" />
            <span className="truncate">
              {activeProject?.name ??
                activeLabel ??
                (selection?.mode === 'auto-new'
                  ? t(
                      autoNewMode === 'after-confirmation'
                        ? 'composer.projects.confirmNew'
                        : 'composer.projects.autoNew',
                    )
                  : selection?.mode === 'none'
                    ? t('composer.projects.none')
                    : undefined) ??
                t('composer.projects.select')}
            </span>
            <ChevronDown className="size-3.5 shrink-0" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          onCloseAutoFocus={onCloseAutoFocus}
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={8}
          className={cn(
            'flex max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-1rem)] overflow-hidden bg-popover p-1 text-popover-foreground shadow-md',
            createMode && 'w-[25rem]',
            panelRoundedClass,
          )}
        >
          <div
            data-slot="composer-project-command"
            className="flex min-h-0 w-full flex-col overflow-hidden"
          >
            {!projectType && !createMode && showFilters && types.length > 0 ? (
              <div className="grid gap-1 p-1">
                <select
                  aria-label={t('composer.projects.application')}
                  className="min-w-0 rounded-chat-item border border-border bg-popover px-2 py-1 text-sm"
                  value={applicationKey}
                  onChange={(event) => {
                    setApplicationKey(event.target.value);
                    setProjectTypeKey('');
                    setSkip(0);
                  }}
                >
                  <option value="">
                    {t('composer.projects.allApplications')}
                  </option>
                  <option value="__unclassified">
                    {t('composer.projects.unclassified')}
                  </option>
                  {applications.map(([key, title]) => (
                    <option key={key} value={key}>
                      {localized(title)}
                    </option>
                  ))}
                </select>
                {applicationKey && applicationKey !== '__unclassified' ? (
                  <select
                    aria-label={t('composer.projects.type')}
                    className="min-w-0 rounded-chat-item border border-border bg-popover px-2 py-1 text-sm"
                    value={projectTypeKey}
                    onChange={(event) => {
                      setProjectTypeKey(event.target.value);
                      setSkip(0);
                    }}
                  >
                    <option value="">{t('composer.projects.allTypes')}</option>
                    {types
                      .filter((type) => type.applicationKey === applicationKey)
                      .map((type) => (
                        <option
                          key={type.projectTypeKey}
                          value={type.projectTypeKey}
                        >
                          {localized(type.title)}
                        </option>
                      ))}
                  </select>
                ) : null}
              </div>
            ) : null}
            {createMode ? (
              <ProjectCreateForm
                setupClient={
                  !onProjectCreate &&
                  createEnabled &&
                  creationType?.binding.kind === 'project'
                    ? client
                    : null
                }
                entryXpertId={xpertId}
                onConfigured={(id, preview, choice) => {
                  const scenario = preview?.scenarios.find(
                    (item) => item.sopKey === choice?.sopKey,
                  );
                  setNotice(
                    preview?.launchAssistant && scenario && xpertId && client
                      ? {
                          client,
                          entry: xpertId,
                          projectId: id,
                          title: scenario.title,
                          assistant: preview.launchAssistant,
                        }
                      : undefined,
                  );

                  onProjectChange?.(id, { mode: 'existing', projectId: id });
                  setCreateMode(false);
                  setNewProjectName('');
                  setOpen(false);
                }}
                types={types.filter(
                  (type) =>
                    type.binding.kind === 'project' &&
                    (!projectType ||
                      (type.applicationKey === projectType.applicationKey &&
                        type.projectTypeKey === projectType.projectTypeKey)) &&
                    (!createProjectTypes ||
                      createProjectTypes.some(
                        (ref) =>
                          ref.applicationKey === type.applicationKey &&
                          ref.projectTypeKey === type.projectTypeKey,
                      )),
                )}
                projectType={creationRef}
                onTypeChange={setCreationChoice}
                name={newProjectName}
                onNameChange={setNewProjectName}
                creating={creating}
                error={createError}
                canCreate={canCreate}
                onCancel={() => {
                  setCreateError(false);
                  setCreateMode(false);
                  setNewProjectName('');
                }}
                onSubmit={async (event) => {
                  event.preventDefault();
                  const name = newProjectName.trim();
                  if (!name || disabled || !canCreate || createRequest.current)
                    return;
                  if (onProjectCreate) {
                    if (creationType) onProjectCreate(name, creationType);
                    else onProjectCreate(name);
                    setOpen(false);
                    return;
                  }
                  if (!client || !xpertId || !createEnabled) return;
                  const controller = new AbortController();
                  createRequest.current = controller;
                  setCreating(true);
                  setCreateError(false);
                  try {
                    const project = await client.projects.create(
                      {
                        name,
                        xpertIds: [xpertId],
                        projectType: creationRef,
                      },
                      { signal: controller.signal },
                    );
                    if (controller.signal.aborted) return;
                    onProjectChange?.(project.id, {
                      mode: 'existing',
                      projectId: project.id,
                    });
                    setCreateMode(false);
                    setNewProjectName('');
                    setOpen(false);
                  } catch {
                    if (!controller.signal.aborted) setCreateError(true);
                  } finally {
                    if (createRequest.current === controller) {
                      createRequest.current = null;
                      setCreating(false);
                    }
                  }
                }}
              />
            ) : (
              <>
                <div
                  data-slot="composer-project-search"
                  className="relative shrink-0"
                >
                  {refreshing && !isLoadingProjects ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 animate-spin text-muted-foreground motion-reduce:animate-none"
                    />
                  ) : null}
                  <span role="status" className="sr-only">
                    {refreshing ? t('composer.projects.loading') : ''}
                  </span>
                  <Input
                    autoFocus
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setSkip(0);
                    }}
                    placeholder={t('composer.projects.search')}
                    className={cn(
                      SELECTOR_SEARCH_CLASS,
                      'pr-10',
                      refreshing && !isLoadingProjects && 'pl-9',
                      menuItemRoundedClass,
                    )}
                  />
                  {!projectType && (types.length > 0 || applicationKey) ? (
                    <ProjectFilterButton
                      active={Boolean(applicationKey)}
                      label={t(
                        applicationKey
                          ? 'composer.projects.clearFilter'
                          : 'composer.projects.filters',
                      )}
                      expanded={applicationKey ? undefined : showFilters}
                      className="absolute right-2 top-1/2 -translate-y-1/2"
                      onClick={
                        applicationKey
                          ? clearTypeFilter
                          : () => setShowFilters((value) => !value)
                      }
                    />
                  ) : null}
                </div>
                <div
                  role="group"
                  aria-label={t('composer.projects.display')}
                  className="mb-1 flex shrink-0 gap-1 px-1"
                >
                  {(['grouped', 'recent'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={view === mode}
                      className={cn(
                        'flex-1 rounded-chat-item px-2 py-1.5 text-xs outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
                        view === mode
                          ? 'bg-accent font-medium text-accent-foreground'
                          : 'text-muted-foreground',
                      )}
                      onClick={() => setView(mode)}
                    >
                      {t(`composer.projects.${mode}`)}
                    </button>
                  ))}
                </div>
                <ProjectListViewport
                  ready={!isLoadingProjects && loadedFor !== null}
                  busy={isLoadingProjects || refreshing || loadingMore}
                  footer={
                    total > PROJECT_PAGE_SIZE ||
                    (loadFailed && projects.length > 0) ? (
                      <div
                        data-slot="composer-project-pagination"
                        className="shrink-0 border-t border-border px-2 py-2 text-xs"
                      >
                        {loadFailed ? (
                          <p
                            role="status"
                            className="mb-1 text-muted-foreground"
                          >
                            {t(
                              skip > 0
                                ? 'composer.projects.loadMoreError'
                                : 'composer.projects.loadError',
                            )}
                          </p>
                        ) : null}
                        <div className="flex items-center justify-between gap-2">
                          <span
                            aria-live="polite"
                            className="text-muted-foreground"
                          >
                            {t('composer.projects.loaded', {
                              count: projects.length,
                              total,
                            })}
                          </span>
                          {nextSkip !== null || loadFailed ? (
                            <button
                              type="button"
                              disabled={loadingMore || refreshing}
                              className="rounded-chat-item px-2 py-1 font-medium outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                              onClick={() => {
                                if (loadFailed) setRetry((value) => value + 1);
                                else if (nextSkip !== null) setSkip(nextSkip);
                              }}
                            >
                              {t(
                                loadingMore
                                  ? 'composer.projects.loading'
                                  : loadFailed
                                    ? 'composer.projects.retry'
                                    : 'composer.projects.loadMore',
                              )}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ) : null
                  }
                >
                  <div
                    data-slot="composer-project-list"
                    className="flex flex-col"
                  >
                    {!query.trim() && autoNewEnabled ? (
                      <button
                        type="button"
                        data-slot="composer-project-auto-new"
                        className={cn(
                          'flex items-center gap-3 px-1.5 py-1 text-left text-sm hover:bg-accent hover:text-accent-foreground',
                          menuItemRoundedClass,
                        )}
                        disabled={disabled}
                        onClick={() => {
                          onProjectChange?.(null, { mode: 'auto-new' });
                          setOpen(false);
                        }}
                      >
                        <span className="flex-1">
                          {t(
                            autoNewMode === 'after-confirmation'
                              ? 'composer.projects.confirmNew'
                              : 'composer.projects.autoNew',
                          )}
                        </span>
                        {!activeProjectId && selection?.mode === 'auto-new' ? (
                          <Check className="size-4 shrink-0" />
                        ) : null}
                      </button>
                    ) : null}
                    {allowNone && !query.trim() ? (
                      <button
                        type="button"
                        data-slot="composer-project-clear"
                        className={cn(
                          'relative flex w-full cursor-default select-none items-center gap-3 px-1.5 py-1 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground',
                          menuItemRoundedClass,
                        )}
                        onClick={() => {
                          if (disabled) return;
                          onProjectChange?.(null, { mode: 'none' });
                          setOpen(false);
                        }}
                      >
                        <span className="min-w-0 flex-1 truncate font-normal">
                          {t('composer.projects.none')}
                        </span>
                        {!activeProjectId && selection?.mode === 'none' ? (
                          <Check className="size-4 shrink-0" />
                        ) : null}
                      </button>
                    ) : null}

                    {isLoadingProjects ? (
                      <ProjectMessage>
                        {t('composer.projects.loading')}
                      </ProjectMessage>
                    ) : (loadFailed || catalogFailed) &&
                      projects.length === 0 ? (
                      <ProjectMessage>
                        {t('composer.projects.loadError')}
                      </ProjectMessage>
                    ) : projects.length === 0 ? (
                      <ProjectMessage>
                        {t('composer.projects.empty')}
                      </ProjectMessage>
                    ) : view === 'recent' ? (
                      projects.map(renderProject)
                    ) : (
                      groups.map((group) => {
                        const filtered =
                          applicationKey ===
                            (group.applicationKey ?? '__unclassified') &&
                          (!projectTypeKey ||
                            projectTypeKey === group.projectTypeKey);
                        const filter = () => {
                          setApplicationKey(
                            group.applicationKey ?? '__unclassified',
                          );
                          setProjectTypeKey(group.projectTypeKey ?? '');
                          setSkip(0);
                        };
                        return (
                          <section
                            key={group.key}
                            aria-label={group.label}
                            className="min-w-0 pb-2 last:pb-0"
                          >
                            <div className="sticky top-0 z-10 flex w-full items-center gap-2 bg-popover px-2 text-xs font-medium text-muted-foreground">
                              <button
                                type="button"
                                data-slot="composer-project-group"
                                className="min-w-0 flex-1 truncate py-2 text-left outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                                title={t('composer.projects.filterType')}
                                onClick={filter}
                              >
                                {group.label}
                              </button>
                              {!projectType && (
                                <ProjectFilterButton
                                  active={filtered}
                                  label={t(
                                    filtered
                                      ? 'composer.projects.clearFilter'
                                      : 'composer.projects.filterType',
                                  )}
                                  onClick={filtered ? clearTypeFilter : filter}
                                />
                              )}
                            </div>
                            {group.projects.map(renderProject)}
                          </section>
                        );
                      })
                    )}
                  </div>
                </ProjectListViewport>
                {createEnabled || onProjectCreate || onProjectTypeCreate ? (
                  <>
                    <Separator className="mt-1" />
                    <button
                      type="button"
                      data-slot="composer-project-create"
                      disabled={!canCreate}
                      className={cn(
                        'flex w-full shrink-0 items-center gap-3 px-1.5 py-1 text-left text-sm font-normal outline-none enabled:hover:bg-accent enabled:hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-50',
                        menuItemRoundedClass,
                      )}
                      onClick={() => {
                        if (!canCreate) return;
                        if (creationType?.binding.kind === 'entity') {
                          onProjectTypeCreate?.({
                            applicationKey: creationType.applicationKey,
                            projectTypeKey: creationType.projectTypeKey,
                          });
                          setOpen(false);
                        } else {
                          setCreationChoice(undefined);
                          setCreateMode(true);
                        }
                      }}
                    >
                      <Plus className="size-4 shrink-0" />
                      <span>
                        {creationType
                          ? `${t('composer.projects.new')} · ${localized(creationType.title)}`
                          : t('composer.projects.new')}
                      </span>
                    </button>
                  </>
                ) : null}
                {discoveryAction && (
                  <>
                    <Separator className="mt-1" />
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full justify-start"
                      onClick={() => {
                        setOpen(false);
                        discoveryAction.onSelect();
                      }}
                    >
                      {discoveryAction.label}
                    </Button>
                  </>
                )}
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>
      {notice &&
        notice.client === client &&
        notice.entry === xpertId &&
        notice.projectId === activeProjectId && (
          <ProjectSetupNotice
            notice={notice}
            dismiss={() => setNotice(undefined)}
          />
        )}
    </div>
  );
}

function ProjectMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-24 items-center justify-center px-4 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}
