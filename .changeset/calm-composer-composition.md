---
'@xpert-ai/chatkit-ui': patch
'@xpert-ai/chatkit-web-component': patch
---

Preserve Chinese IME composition when entering the first character in an empty composer by cancelling stale focus requests and leaving native input selections untouched. Respect native composition events and IME confirmation keys to prevent premature submission.

Focus the composer directly through the frame bridge without first focusing the iframe, which interrupts active IME composition when the host's initialization focus command arrives after typing has begun.
