import * as React from 'react';
import {
  ChevronDown,
  ExpandIcon,
  ChevronUp,
} from '@xpert-ai/chatkit-primitives/components/ui/icons';
import { useChatkitTranslation } from '../../i18n/useChatkitTranslation';

type Props = {
  body: React.RefObject<HTMLDivElement | null>;
  value?: string;
  version?: number;
  files?: React.ReactNode;
};

// The contenteditable stays mounted. Only its scroll viewport changes size.
export function FloatingDraft({ body, value, version, files }: Props) {
  const { t } = useChatkitTranslation();
  const [expanded, setExpanded] = React.useState(false);
  const [preview, setPreview] = React.useState<string | null>(null);
  React.useLayoutEffect(() => {
    if (!value) setExpanded(false);
  }, [version, value]);
  React.useLayoutEffect(() => {
    const viewport = body.current;
    const editor = viewport?.querySelector<HTMLElement>('[role="textbox"]');
    if (!viewport || !editor) return;

    const measure = () => {
      if (expanded) return;
      const line = parseFloat(getComputedStyle(editor).lineHeight);
      if (!line || !viewport.clientWidth) return;
      const cap = viewport.clientWidth / line < 18 ? 5 : 4;
      let height = Math.ceil(cap * line);
      let excerpt = '';
      // A paragraph boundary is a convenient preview break regardless of language.
      // Only use a real text node; never slice through an inline token.
      const last = editor.lastChild;
      if (last instanceof Text && last.data.includes('\n\n')) {
        const offset = last.data.indexOf('\n\n');
        const range = editor.ownerDocument.createRange();
        range.setStart(last, offset);
        range.collapse(true);
        const rect = range.getBoundingClientRect();
        const rows =
          Math.round((rect.top - editor.getBoundingClientRect().top) / line) +
          1;
        if (rows > 0 && rows <= cap && rect.height) {
          height = Math.ceil(rows * line);
          excerpt = last.data.slice(offset + 2, offset + 142).trim();
        }
      }
      viewport.style.setProperty('--floating-preview-height', `${height}px`);
      const overflow = viewport.scrollHeight > viewport.clientHeight + 1;
      viewport.toggleAttribute('data-preview', overflow);
      if (overflow) viewport.scrollTop = 0;
      setPreview(overflow ? excerpt : null);
    };
    viewport.toggleAttribute('data-editing', expanded);
    measure();

    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    observer?.observe(viewport);
    observer?.observe(editor);
    return () => {
      observer?.disconnect();
      viewport.removeAttribute('data-preview');
      viewport.removeAttribute('data-editing');
      viewport.style.removeProperty('--floating-preview-height');
    };
  }, [body, expanded, value, version]);
  // Host draft insertion sets the selection in a layout effect. Listen for
  // subsequent edits without treating that programmatic focus as user input.
  React.useEffect(() => {
    const viewport = body.current;
    const editor = viewport?.querySelector<HTMLElement>('[role="textbox"]');
    if (!viewport || !editor) return;
    const beginEditing = () => {
      if (
        viewport.hasAttribute('data-preview') ||
        viewport.scrollHeight > viewport.clientHeight + 1
      )
        setExpanded(true);
    };
    editor.addEventListener('focus', beginEditing);
    editor.addEventListener('pointerdown', beginEditing);
    editor.addEventListener('beforeinput', beginEditing);
    editor.addEventListener('input', beginEditing);
    editor.addEventListener('keydown', beginEditing);
    return () => {
      editor.removeEventListener('focus', beginEditing);
      editor.removeEventListener('pointerdown', beginEditing);
      editor.removeEventListener('beforeinput', beginEditing);
      editor.removeEventListener('input', beginEditing);
      editor.removeEventListener('keydown', beginEditing);
    };
  }, [body, version]);
  function toggle() {
    setExpanded(!expanded);
    if (!expanded)
      body.current
        ?.querySelector<HTMLElement>('[role="textbox"]')
        ?.focus({ preventScroll: true });
  }
  const label = t(
    expanded ? 'workbench.composer.collapse' : 'workbench.composer.expand',
  );
  return (
    <>
      <div data-slot="floating-draft-head">
        {files}
        <button
          type="button"
          className="floating-expand rounded-chat-item"
          title={label}
          aria-label={label}
          aria-expanded={expanded}
          onClick={toggle}
        >
          {expanded ? <ChevronUp /> : <ExpandIcon />}
        </button>
      </div>
      {!expanded && preview !== null && (
        <button
          type="button"
          className="floating-read-more rounded-chat-item"
          onClick={toggle}
        >
          <ChevronDown />
          <span>{t('workbench.composer.readMore')}</span>
          {preview && <span className="truncate">{preview}</span>}
        </button>
      )}
    </>
  );
}
