# INKORA Architecture

## Application

Vite + React + TypeScript

## Core principle

Notes and PDF documents share one unified editor engine.

## Unified document model

Both document kinds use:

- DocumentModel
- DocumentPage
- DocumentElement

Each page owns an editable list of elements.

## Notes

A note page contains a configurable background and
the shared document elements.

## PDF

A PDF page uses its original PDF source as its background.
Editable elements are stored in the same page model used by notes.

PDF rendering and PDF import/export are handled by the PDF module.

## Shared elements

- Pen strokes
- Pencil strokes
- Markers and highlighters
- Text
- Images
- Video
- Audio attachments
- Shapes
- Lines and arrows
- Tables
- Charts
- Diagrams
- Sticky notes
- Links
- Task lists
- Icons

## Shared editor operations

- Select
- Move
- Resize
- Rotate
- Edit
- Delete
- Undo
- Redo
- Copy and paste

## Storage

Dexie and IndexedDB provide local document and media storage.

## PDF processing

PDF.js handles PDF rendering.

pdf-lib handles PDF modifications and export.

## Drawing

Pointer Events and Canvas will be used in the drawing engine.
Perfect Freehand is available for stroke rendering.

## PWA

Vite PWA provides the service worker and installable manifest.

## Development rule

Never create separate pen or annotation implementations
for notes and PDFs. Both must use the shared editor model.
