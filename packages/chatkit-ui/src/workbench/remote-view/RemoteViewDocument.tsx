import * as React from 'react';
import { type createRemoteTheme, withInitialRemoteTheme } from './remote-theme';

export function RemoteViewDocument({
  html,
  publicReadOnly,
  theme,
  ...props
}: React.ComponentPropsWithRef<'iframe'> & {
  html: string;
  publicReadOnly: boolean;
  theme: ReturnType<typeof createRemoteTheme>;
}) {
  // Keyed by instanceId. Rewriting srcDoc on a live theme change would
  // navigate the frame and discard drafts. The bridge handles later updates.
  const [srcDoc] = React.useState(() => withInitialRemoteTheme(html, theme));
  // Keep an opaque origin. Public documents do not need OAuth, downloads or forms.
  return (
    <iframe
      {...props}
      srcDoc={srcDoc}
      sandbox={
        publicReadOnly
          ? 'allow-scripts'
          : 'allow-downloads allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-scripts'
      }
    />
  );
}
