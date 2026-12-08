# Notes Screenshot

Capture a region of the desktop and annotate it, WeChat-style: pick a region with the system
screenshot picker, mark it up, then press **Done** to copy the result to the system clipboard and
save it as a PNG file.

## Usage

- Run **Screenshot & Annotate** from the Command Palette, or press <kbd>⌘⇧A</kbd> on macOS.
- Drag to select a region of the screen (or press Space and click a window). Press Escape to cancel.
- Annotate with the rectangle, ellipse, arrow, text and crop tools; undo and redo with <kbd>⌘Z</kbd>
  and <kbd>⇧⌘Z</kbd>. **Done** copies the image to the clipboard and asks where to save it;
  **Cancel** (or <kbd>Esc</kbd>) discards it.

## macOS screen recording permission

The first capture asks macOS for the *Screen Recording* permission for Notes. If a capture fails
because the permission is missing, grant it in **System Settings → Privacy & Security → Screen
Recording** and run the command again.

## Platform support

Desktop capture is currently implemented on macOS only; on Windows and Linux the command explains
that it is not supported yet.
