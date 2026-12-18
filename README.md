# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Sharing Inkora documents

Open a document and use the download button in the editor header to save a
`.inkora` transfer file. It contains the document and its attached media. In
another Inkora installation, choose **Add file** in the library and select the
`.inkora` file; it will be imported as a separate copy with new internal IDs.
If that copy is edited and sent back, import its updated file into the library
that contains the original note. Inkora compares the shared base with both
versions, applies independent changes automatically, and asks you to choose
which version to keep when the same part was changed on both sides. Older
transfer files without collaboration data continue to import as separate copies.
Transfer files are local and are not password-protected. The current import and
export size limit is 500 MB.

## Offline library

Notes, edits, folders, imported PDFs, PowerPoint presentations, and their
attachments are stored locally in this browser's IndexedDB. Library import,
editing, and document rendering do not upload these files or require API
connectivity. On the hosted app, open it once while online and let the
installation finish caching its runtime (including the PDF worker and
PowerPoint renderer) before using it offline. Local browser data is specific
to this browser and origin; clearing site data or running out of browser
storage can remove it. Export important work as an `.inkora` file and keep a
separate backup.

## Linking note elements

Each note element receives a unique random 10-digit code. Select an element,
open **Link**, and enter another element's code to create a two-way link. The
link panel lists connected elements and can navigate to them, including on
another page in the same document.

## Vertical timelines

Use **تایم‌لاین** in the editor toolbar to add an editable vertical timeline.
Add main events or branches, set each event's date and status, and choose from
20 card designs and 30 color palettes. Timeline content and styling are
preserved in `.inkora` transfer files.

## Data charts

Use **چارت و نمودار** to create a chart from editable category and numeric
series data. Choose from 20 chart types, 20 visual designs, and 30 color
palettes. Data, labels, and styling remain editable on the page and are
preserved in `.inkora` transfer files.

## Shapes

Choose **افزودن شکل** in the editor tools to add a shape to a page. The picker
includes 100 geometric and symbol shapes, 100 colors, and 20 visual designs.
Shapes remain selectable and editable with the existing editor tools and are
preserved in `.inkora` transfer files.

## PowerPoint presentations

Import a `.pptx` file from the library to open each slide as a page in the
editor. Use the existing page navigation, zoom, and drawing tools to move
through slides and annotate them. Slide contents are rendered locally in the
browser; the original presentation is retained in the document and included
when sharing it as an `.inkora` file. PowerPoint animations and transitions
are not supported, and some presentation features may render differently.

## Roadmaps

Use **نقشه راه** to connect two elements on the same page with a curved route.
Choose from 10 line designs and 10 colors, then drag the two control handles in
the preview to shape the curve. Select a route on the page to adjust its curve;
or select an element and use its **نقشه راه** action to start a route with that
element preselected. Routes stay attached to their connected elements when
they move and are preserved in `.inkora` transfer files.

## Local community workspace

The app navigation includes the existing notes library, a chat room, and an
advisor room. The chat room stores local conversations, groups, channels,
messages, file attachments, and recorded voice messages in IndexedDB. It
supports message replies, forwards, edits, deletion, reactions, contacts by
profile code, private conversations, date separators, and a compact message
action menu with 20 animated reactions. The chat viewport stays fixed while
the conversation and sidebar scroll independently; its orange/green wallpaper
is generated with CSS and does not require an external image.

The navigation bell opens local message and membership notifications. Group
and channel owners can configure public discovery, join approval, invite links,
posting permissions, slow mode, attachments, voice messages, reactions,
protected content, pinned messages, member moderation, and other content and
member controls. Public slugs and invite links can be copied, and blocked
contacts cannot start or continue private conversations.

These features are a browser-local prototype, not a networked chat service:
accounts, messages, blocks, notifications, and group membership live in the
current browser's IndexedDB. A copied invite/public link only resolves in a
browser that already has the matching local data; links, messages, and
consultation connections do not sync across devices until a backend is added.

The moderation and invitation controls follow familiar group-management
patterns such as granular admin rights, join requests, and revocable invite
links. See Telegram's official [group and channel FAQ](https://telegram.org/faq#groups-and-channels),
[admin rights](https://core.telegram.org/api/rights), and
[invite-link documentation](https://core.telegram.org/api/invites) for the
reference concepts.

## Weekly advisor planner

The advisor room now includes a local weekly plan for each linked student.
Plans are stored in IndexedDB and use a repository abstraction under
`src/features/counselor-room/weekly-planner/repositories`, so the storage
implementation can later be replaced by an API without changing the React
components.

The current planner supports separate plans per advisor/student/week,
Saturday-to-Friday Persian calendar navigation, advisor-managed columns and
cells, 20 highlight colors, existing INKORA Lucide icon and animation assets,
task completion, weekly and daily progress, move requests, morning reports,
approval/rejection reviews, and activity logging. Locked, non-task, and
student-only controls are enforced in the service layer as well as the UI.
