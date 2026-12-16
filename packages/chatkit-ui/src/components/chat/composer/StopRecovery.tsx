import { useState } from 'react';
import { useChatkitTranslation } from '../../../i18n/useChatkitTranslation';
import type { ThreadRunControl } from '@xpert-ai/xpert-sdk';
import { Button } from '../../ui/button';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from '../../ui/alert-dialog';

export function StopRecovery({
  mode,
  disabled,
  onConfirm,
}: {
  mode: NonNullable<ThreadRunControl['recovery']>;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const { t } = useChatkitTranslation();
  const [open, setOpen] = useState(false);
  const label = t(
    mode === 'recover'
      ? 'threadControl.recoverChat'
      : 'threadControl.forceStop',
  );
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="outline"
        className="h-8 px-2 text-xs"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{label}</AlertDialogTitle>
          <AlertDialogDescription>
            {t(
              mode === 'recover'
                ? 'threadControl.recoverChatDescription'
                : 'threadControl.forceStopDescription',
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            {t('threadControl.cancelRecovery')}
          </AlertDialogCancel>
          <AlertDialogAction disabled={disabled} onClick={onConfirm}>
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
