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

## Roadmaps

Use **نقشه راه** to connect two elements on the same page with a curved route.
Choose from 10 line designs and 10 colors, then drag the two control handles in
the preview to shape the curve. Select a route on the page to adjust its curve;
or select an element and use its **نقشه راه** action to start a route with that
element preselected. Routes stay attached to their connected elements when
they move and are preserved in `.inkora` transfer files.
