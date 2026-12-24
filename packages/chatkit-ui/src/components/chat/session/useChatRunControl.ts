import { useChatkitTranslation } from '../../../i18n/useChatkitTranslation';
import * as React from 'react';
import type { useChatBranchState } from './useChatBranchState';
import type { useChatEnvironment } from './useChatEnvironment';

type ChatRunControlOptions = Pick<
  ReturnType<typeof useChatBranchState>,
  'isChangingBranch' | 'activeBranchRef'
> & {
  branchState: Pick<
    ReturnType<typeof useChatBranchState>['branchState'],
    'current' | 'refresh'
  > & { controlUnavailable?: boolean };
  stream: Pick<
    ReturnType<typeof useChatEnvironment>['stream'],
    | 'connectionState'
    | 'threadId'
    | 'isLoading'
    | 'activeRunId'
    | 'isThreadInterrupted'
    | 'stop'
    | 'pauseRun'
    | 'resumeRun'
  >;
};

export function useChatRunControl({
  branchState,
  stream,
  isChangingBranch,
  activeBranchRef,
}: ChatRunControlOptions) {
  const { t } = useChatkitTranslation();
  const connected =
    !stream.connectionState || stream.connectionState === 'connected';
  const [runControlRequest, setRunControlRequest] = React.useState<{
    action: 'pause' | 'resume' | 'stop' | 'force';
    threadId: string;
    runId: string;
  } | null>(null);

  const runControlRequestRef = React.useRef<typeof runControlRequest>(null);
  const [runControlError, setRunControlError] = React.useState<{
    threadId: string;
    message: string;
  } | null>(null);

  const [acceptedStop, setAcceptedStop] = React.useState<{
    threadId: string;
    runId: string;
  } | null>(null);
  React.useEffect(() => {
    setAcceptedStop(null);
  }, [stream.threadId]);
  const errorGenerationRef = React.useRef(0);
  const clearRunControlError = React.useCallback(() => {
    errorGenerationRef.current += 1;
    setRunControlError(null);
  }, []);
  React.useEffect(clearRunControlError, [
    stream.threadId,
    clearRunControlError,
  ]);

  const controlView = branchState.current?.controlView;
  const targetMatches =
    !controlView ||
    !stream.isLoading ||
    !stream.activeRunId ||
    controlView.runId === stream.activeRunId;
  const controlsFresh =
    connected && !branchState.controlUnavailable && targetMatches;
  // A missing control view is an indeterminate capability state. The stream
  // can still be cancelled by run id, but it must never be treated as proof
  // that the runtime supports a resumable pause.
  const canPauseRun = Boolean(controlsFresh && controlView?.actions.canPause);
  const canResumeRun = Boolean(controlsFresh && controlView?.actions.canResume);
  const resumePauseId = controlView?.pauseId;

  React.useEffect(() => {
    if (
      acceptedStop?.threadId === stream.threadId &&
      controlView &&
      (controlView.runId !== acceptedStop.runId ||
        ['stopped', 'completed', 'failed', 'idle'].includes(controlView.state))
    )
      setAcceptedStop(null);
  }, [acceptedStop, controlView, stream.threadId]);
  const currentRunControl = branchState.current?.runControl;
  const pauseRunId = controlView
    ? controlView.runId
    : stream.isLoading
      ? (stream.activeRunId ?? currentRunControl?.executionId ?? null)
      : (currentRunControl?.executionId ?? stream.activeRunId ?? null);

  const isRunPausing =
    (runControlRequest?.threadId === stream.threadId &&
      runControlRequest.action === 'pause') ||
    (controlView
      ? controlView.state === 'pausing'
      : branchState.current?.status === 'pausing');

  const isRunPaused = controlView
    ? controlView.state === 'paused'
    : branchState.current?.status === 'paused';
  const isPauseActive = isRunPausing || isRunPaused;
  const confirmedStop =
    controlsFresh &&
    controlView?.state === 'stopped' &&
    controlView.threadId === stream.threadId &&
    !!controlView.runId;
  const isStoppingRun =
    (runControlRequest?.threadId === stream.threadId &&
      runControlRequest.action === 'stop' &&
      !(confirmedStop && controlView.runId === runControlRequest.runId)) ||
    acceptedStop?.threadId === stream.threadId ||
    (controlView
      ? controlView.state === 'stopping'
      : currentRunControl?.state === 'terminating');
  const stopRecovery =
    controlsFresh &&
    controlView?.state === 'stopping' &&
    controlView.threadId === stream.threadId &&
    controlView.actions.canTerminate &&
    currentRunControl?.state === 'terminating' &&
    currentRunControl.executionId === controlView.runId &&
    currentRunControl.recovery
      ? {
          runId: currentRunControl.executionId,
          mode: currentRunControl.recovery,
          pending:
            runControlRequest?.threadId === stream.threadId &&
            runControlRequest.action === 'force',
        }
      : null;
  // Stopping only needs the active run identity. Keep Stop available while the
  // first control-view read is pending, but do not infer pause/resume support
  // from the stream because those actions require server capabilities.
  const canStopRun =
    !isStoppingRun &&
    targetMatches &&
    (controlView
      ? !branchState.controlUnavailable && controlView.actions.canTerminate
      : Boolean(
          stream.threadId &&
          stream.activeRunId &&
          (stream.isLoading ||
            ['busy', 'pausing', 'paused'].includes(
              branchState.current?.status ?? '',
            )),
        ));
  const isResumingRun =
    runControlRequest?.threadId === stream.threadId &&
    runControlRequest.action === 'resume';

  const outputPending =
    stream.isLoading &&
    !(confirmedStop && controlView.runId === stream.activeRunId);
  const isVisibleStreaming =
    connected && outputPending && !stream.isThreadInterrupted;
  // Output consumers reconnect independently of the admitted execution.
  const isRunActive =
    outputPending ||
    (controlView
      ? targetMatches &&
        ['running', 'pausing', 'stopping'].includes(controlView.state)
      : ['busy', 'pausing'].includes(branchState.current?.status ?? '') ||
        ['running', 'terminating'].includes(currentRunControl?.state ?? ''));
  const handleComposerRunControl = async (
    action: 'pause' | 'resume' | 'stop' | 'force',
  ) => {
    const sourceThreadId = stream.threadId;
    if (
      !sourceThreadId ||
      !pauseRunId ||
      isChangingBranch ||
      (action === 'force'
        ? !stopRecovery || activeBranchRef.current !== sourceThreadId
        : isStoppingRun) ||
      isResumingRun
    )
      return;
    if (
      action === 'resume' &&
      (!canResumeRun || !isRunPaused || !resumePauseId)
    )
      return;
    if (action === 'pause' && (!canPauseRun || isRunPaused || isRunPausing))
      return;
    if (action === 'stop' && !canStopRun) return;
    // A durable stopping view can arrive before the first HTTP response.
    const pending = runControlRequestRef.current;
    if (
      action !== 'stop' &&
      pending?.threadId === sourceThreadId &&
      !(
        action === 'force' &&
        pending.action === 'stop' &&
        pending.runId === pauseRunId
      )
    )
      return;
    const runId = pauseRunId;
    const request = {
      action,
      threadId: sourceThreadId,
      runId,
    };
    runControlRequestRef.current = request;
    setRunControlRequest(request);
    clearRunControlError();
    const errorGeneration = errorGenerationRef.current;
    try {
      if (action === 'force') {
        await stream.stop(request.runId, 'force');
      } else if (action === 'stop') {
        await stream.stop(request.runId);
        if (
          activeBranchRef.current === sourceThreadId &&
          runControlRequestRef.current === request &&
          errorGenerationRef.current === errorGeneration
        )
          setAcceptedStop({ threadId: sourceThreadId, runId });
      } else if (action === 'resume' && resumePauseId) {
        await stream.resumeRun(request.runId, resumePauseId);
      } else if (action === 'pause') {
        await stream.pauseRun(request.runId);
      }
    } catch (error) {
      if (
        activeBranchRef.current === sourceThreadId &&
        runControlRequestRef.current === request &&
        errorGenerationRef.current === errorGeneration
      ) {
        setRunControlError({
          threadId: sourceThreadId,
          message:
            action === 'force'
              ? t('threadControl.recoveryUnconfirmed')
              : t('connection.actionUnconfirmed'),
        });
      }
    } finally {
      if (activeBranchRef.current === sourceThreadId)
        await branchState.refresh();
      if (runControlRequestRef.current === request) {
        runControlRequestRef.current = null;
        setRunControlRequest(null);
      }
    }
  };
  return {
    controlView,
    resumePauseId,
    canRespond:
      controlsFresh &&
      !isStoppingRun &&
      (!controlView || controlView.actions.canRespond),
    canResumeRun,
    canSubmit:
      !isStoppingRun &&
      !branchState.controlUnavailable &&
      (controlView
        ? controlsFresh &&
          (controlView.actions.canSend ||
            (controlView.actions.canQueue && stream.isLoading))
        : !isStoppingRun),
    stopRecovery,
    controlStatus: isStoppingRun ? 'stopping' : controlView?.state,
    isResumingRun,
    isRunPausing,
    isRunPaused,
    isVisibleStreaming,
    isRunActive,
    isPauseActive,
    runControlError,
    clearRunControlError,
    canPauseRun,
    handleComposerRunControl,
    canStopRun,
    isStoppingRun,
    currentRunControl,
  };
}
