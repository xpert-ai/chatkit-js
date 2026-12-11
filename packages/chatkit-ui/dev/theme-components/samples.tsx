import * as React from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Calendar,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
  NativeSelect,
  Popover,
  PopoverContent,
  PopoverTrigger,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@xpert-ai/chatkit-primitives';
import { Pencil } from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { RequestUserInputPanel } from '../../src/components/composer/request-user-input-panel';
import type { PendingRequestUserInput } from '../../src/providers/Stream';
import type { Settings } from './settings';

const row = 'flex flex-wrap items-center gap-(--density-gap)';

function Buttons() {
  const { t } = useTranslation('themePreview');
  return (
    <div className="space-y-5">
      <div className={row}>
        <Button data-testid="default-button">{t('save')}</Button>
        <Button variant="outline">{t('outline')}</Button>
        <Button variant="secondary">{t('secondary')}</Button>
        <Button variant="ghost">{t('ghost')}</Button>
        <Button variant="destructive">{t('destructive')}</Button>
        <Button disabled>{t('disabled')}</Button>
      </div>
      <div className={row}>
        {(['xs', 'sm', 'default', 'lg'] as const).map((size) => (
          <Button
            key={size}
            size={size}
            variant="outline"
            data-testid={`button-${size}`}
          >
            {size}
          </Button>
        ))}
        {(['icon-xs', 'icon-sm', 'icon', 'icon-lg'] as const).map((size) => (
          <Button
            key={size}
            size={size}
            variant="outline"
            aria-label={`${t('edit')} ${size}`}
          >
            <Pencil />
          </Button>
        ))}
      </div>
    </div>
  );
}

function Inputs() {
  const { t } = useTranslation('themePreview');
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="space-y-2 text-sm">
        {t('field')}
        <Input
          aria-label={t('field')}
          defaultValue={t('example')}
          data-testid="input"
        />
      </label>
      <label className="space-y-2 text-sm">
        {t('disabled')}
        <Input disabled value={t('example')} readOnly />
      </label>
      <Textarea aria-label="Textarea" placeholder={t('details')} />
      <InputGroup className="self-start" data-testid="input-group">
        <InputGroupAddon>
          <Pencil />
        </InputGroupAddon>
        <InputGroupTextarea
          rows={1}
          aria-label="InputGroup"
          placeholder={t('reply')}
        />
      </InputGroup>
      <Select defaultValue="monthly">
        <SelectTrigger aria-label="Select">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="monthly">{t('monthly')}</SelectItem>
          <SelectItem value="history">{t('history')}</SelectItem>
        </SelectContent>
      </Select>
      <NativeSelect aria-label="NativeSelect" defaultValue="monthly">
        <option value="monthly">{t('monthly')}</option>
        <option value="history">{t('history')}</option>
      </NativeSelect>
    </div>
  );
}

function Selection() {
  const { t } = useTranslation('themePreview');
  return (
    <div className="space-y-5">
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t('overview')}</TabsTrigger>
          <TabsTrigger value="activity">{t('activity')}</TabsTrigger>
          <TabsTrigger disabled value="disabled">
            {t('disabled')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="text-sm text-muted-foreground">
          {t('tabCopy')}
        </TabsContent>
        <TabsContent value="activity" className="text-sm text-muted-foreground">
          {t('activity')}
        </TabsContent>
      </Tabs>
      <div className={row}>
        <label className={row}>
          <Checkbox defaultChecked data-testid="checkbox" />
          {t('check')}
        </label>
        <label className={row}>
          <Checkbox disabled />
          {t('disabled')}
        </label>
      </div>
      <RadioGroup defaultValue="manual" aria-label={t('radio')}>
        <label className={row}>
          <RadioGroupItem value="manual" />
          {t('manual')}
        </label>
        <label className={row}>
          <RadioGroupItem value="automatic" />
          {t('automatic')}
        </label>
      </RadioGroup>
      <div className={row}>
        <Badge>{t('badge')}</Badge>
        <Badge variant="secondary">Secondary</Badge>
        <Badge variant="outline">Outline</Badge>
        <Badge variant="keycap" data-testid="keycap">
          1
        </Badge>
        <Badge variant="keycap">12</Badge>
        <Avatar>
          <AvatarFallback>CK</AvatarFallback>
        </Avatar>
        <Toggle variant="outline" aria-label="Toggle" data-testid="toggle">
          Aa
        </Toggle>
      </div>
    </div>
  );
}

function Surfaces() {
  const { t } = useTranslation('themePreview');
  return (
    <div className="space-y-6">
      <Card data-testid="card">
        <CardHeader>
          <CardTitle>{t('cardTitle')}</CardTitle>
          <CardDescription>{t('cardCopy')}</CardDescription>
        </CardHeader>
        <CardContent className="pt-(--density-gap)">
          <Input aria-label={t('cardTitle')} defaultValue={t('example')} />
        </CardContent>
        <CardFooter>
          <Button>{t('save')}</Button>
        </CardFooter>
      </Card>
      <div className={row}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">{t('menu')}</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-52">
            <DropdownMenuItem>{t('rename')}</DropdownMenuItem>
            <DropdownMenuItem>{t('duplicate')}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled>{t('archived')}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">{t('popover')}</Button>
          </PopoverTrigger>
          <PopoverContent>
            <p className="mb-3 text-sm">{t('cardCopy')}</p>
            <Input aria-label="Popover Input" defaultValue={t('example')} />
          </PopoverContent>
        </Popover>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline">{t('tooltip')}</Button>
          </TooltipTrigger>
          <TooltipContent className="max-w-64 break-all">
            {t('tooltipCopy')}
          </TooltipContent>
        </Tooltip>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">{t('dialog')}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('dialogTitle')}</DialogTitle>
              <DialogDescription>{t('dialogCopy')}</DialogDescription>
            </DialogHeader>
            <Input aria-label="Dialog Input" defaultValue={t('example')} />
            <DialogClose asChild>
              <Button variant="outline">{t('close')}</Button>
            </DialogClose>
          </DialogContent>
        </Dialog>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline">{t('alert')}</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('dialogTitle')}</AlertDialogTitle>
              <AlertDialogDescription>{t('dialogCopy')}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
              <AlertDialogAction>{t('confirm')}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

function Question() {
  const { t } = useTranslation('themePreview');
  const [round, setRound] = React.useState(0);
  const [receipt, setReceipt] = React.useState('');
  const request: PendingRequestUserInput = {
    id: `theme-question-${round}`,
    toolCallId: `theme-question-${round}`,
    createdAt: 1,
    params: {
      schemaVersion: 1,
      mode: 'blocking',
      purpose: 'clarification',
      questions: [
        {
          id: 'scope',
          header: t('question'),
          question: t('questionBody'),
          options: [
            { label: t('monthly'), description: 'current_month' },
            { label: t('history'), description: 'all_history' },
          ],
        },
      ],
    },
  };
  return (
    <>
      {receipt ? (
        <p role="status" className="mb-4 text-sm">
          {receipt}
        </p>
      ) : (
        <RequestUserInputPanel
          key={round}
          request={request}
          attachToComposer={false}
          onDismiss={() => setReceipt(t('skipped'))}
          onSubmit={() => setReceipt(t('submitted'))}
        />
      )}
      <Button
        variant="ghost"
        className="mt-4"
        onClick={() => {
          setReceipt('');
          setRound((value) => value + 1);
        }}
      >
        {t('reset')}
      </Button>
    </>
  );
}

function CalendarSample() {
  const [date, setDate] = React.useState<Date | undefined>(
    new Date(2026, 11, 11),
  );
  return (
    <Calendar
      mode="single"
      selected={date}
      onSelect={setDate}
      defaultMonth={new Date(2026, 11, 1)}
    />
  );
}

const samples = [
  { id: 'buttons', note: 'buttonNote', Component: Buttons },
  { id: 'inputs', note: 'inputNote', Component: Inputs },
  { id: 'selection', note: 'selectionNote', Component: Selection },
  { id: 'surfaces', note: 'surfaceNote', Component: Surfaces },
  { id: 'calendar', note: 'calendarNote', Component: CalendarSample },
  { id: 'question', note: 'questionNote', Component: Question },
] as const;

export function Samples({ section }: { section: Settings['section'] }) {
  const { t } = useTranslation('themePreview');
  return (
    <div className="divide-y divide-border">
      {samples
        .filter((sample) => section === 'all' || sample.id === section)
        .map(({ id, note, Component }) => (
          <section
            key={id}
            data-sample={id}
            className="space-y-4 py-6 first:pt-2"
          >
            <header>
              <h2 className="text-lg font-semibold">{t(id)}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t(note)}
              </p>
            </header>
            <Component />
          </section>
        ))}
    </div>
  );
}
