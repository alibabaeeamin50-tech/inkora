
import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import { nanoid } from "nanoid";

import type {
  DocumentModel,
  DocumentPage,
  PageBackground,
  PageScrollExtent
} from "../../documents/models/document.types";

import type {
  DocumentElement
} from "../../documents/models/element.types";

import type {
  EraserMode,
  InkPoint
} from "../models/ink.types";

import {
  erasePageElements
} from "../engine/eraserEngine";

import {
  translateElement
} from "../engine/selectionEngine";

import {
  getDocument,
  saveDocument
} from "../../storage/repositories/documentRepository";

import {
  connectDocumentElements,
  disconnectDocumentElements,
  ensureElementLinkCodes,
  prepareElementForDocument,
  pruneDeletedElementLinks
} from "../../documents/services/elementLinkService";
import {
  refreshRoadmapBounds
} from "../../roadmaps/services/roadmapGeometry";

// ==========================================
// TYPES
// ==========================================

export type EditorSaveStatus =
  | "loading"
  | "saved"
  | "saving"
  | "error";



  function areLineStylesEqual(
  first: PageBackground["lineStyle"],
  second: PageBackground["lineStyle"]
): boolean {
  if (first === second) return true;

  if (!first || !second) return false;

  return (
    first.kind === second.kind &&
    first.color === second.color &&
    first.opacity === second.opacity &&
    first.spacing === second.spacing &&
    first.thickness === second.thickness &&
    first.showMargin === second.showMargin &&
    first.decorativePattern === second.decorativePattern
  );
}

// ==========================================
// EDITOR DOCUMENT HOOK
// ==========================================

export function useEditorDocument(
  documentId: string
) {
  // ----------------------------------------
  // DOCUMENT STATE
  // ----------------------------------------

  const [document, setDocument] =
    useState<DocumentModel | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [dirty, setDirty] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [saveStatus, setSaveStatus] =
    useState<EditorSaveStatus>("loading");

  // ----------------------------------------
  // HISTORY STATE
  // ----------------------------------------

  const [past, setPast] =
    useState<DocumentModel[]>([]);

  const [future, setFuture] =
    useState<DocumentModel[]>([]);

  // ----------------------------------------
  // REFERENCES
  // ----------------------------------------

  const documentRef =
    useRef<DocumentModel | null>(null);

  const pastRef =
    useRef<DocumentModel[]>([]);

  const futureRef =
    useRef<DocumentModel[]>([]);

  // ==========================================
  // LOAD DOCUMENT
  // ==========================================

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);

      // Clear any previous document before a new id is read. EditorWorkspace
      // may remain mounted while navigation changes the active document.
      documentRef.current = null;
      pastRef.current = [];
      futureRef.current = [];
      setDocument(null);
      setPast([]);
      setFuture([]);
      setDirty(false);

      setError(null);

      setSaveStatus("loading");

      try {
        const result = await getDocument(documentId);

        if (!active) return;

        if (!result) {
          documentRef.current = null;

          setDocument(null);

          setError(
            "سند موردنظر در کتابخانه پیدا نشد."
          );

          return;
        }

        const documentWithLinkCodes =
          ensureElementLinkCodes(result);

        // Update document references.
        documentRef.current = documentWithLinkCodes;

        pastRef.current = [];
        futureRef.current = [];

        // Update React states.
        setDocument(documentWithLinkCodes);

        setPast([]);
        setFuture([]);

        setDirty(documentWithLinkCodes !== result);

        setSaveStatus("saved");

      } catch (loadError) {
        console.error(
          "Loading document failed:",
          loadError
        );

        if (active) {
          setError(
            "بارگذاری سند ناموفق بود."
          );

          setDocument(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [documentId]);

  // ==========================================
  // AUTOMATIC SAVE
  // ==========================================

  useEffect(() => {
    if (!document || !dirty) return;

    const snapshot = document;

    setSaveStatus("saving");

    const timer = window.setTimeout(
      async () => {
        try {
          if (
            documentRef.current?.id !== snapshot.id ||
            documentRef.current.updatedAt !== snapshot.updatedAt
          ) {
            return;
          }

          await saveDocument(snapshot);

          const latest = documentRef.current;

          // Only mark the current revision as saved.
          if (
            latest?.id === snapshot.id &&
            latest.updatedAt === snapshot.updatedAt
          ) {
            setDirty(false);

            setSaveStatus("saved");
          }
        } catch (saveError) {
          console.error(
            "Autosave failed:",
            saveError
          );

          const latest = documentRef.current;

          if (
            latest?.id === snapshot.id &&
            latest.updatedAt === snapshot.updatedAt
          ) {
            setSaveStatus("error");
          }
        }
      },
      500
    );

    return () => {
      window.clearTimeout(timer);
    };
  }, [document, dirty]);

  // ==========================================
  // COMMIT DOCUMENT CHANGE
  // ==========================================

  const commit = useCallback(
    (next: DocumentModel) => {
      const current = documentRef.current;

      if (!current) return;

      // Store previous document in history.
      const nextPast = [
        ...pastRef.current,
        current
      ].slice(-80);

      pastRef.current = nextPast;

      setPast(nextPast);

      // Clear redo history.
      futureRef.current = [];

      setFuture([]);

      // Create updated document.
      const updated: DocumentModel = {
        ...next,
        pages: next.pages.map((page) => ({
          ...page,
          elements: refreshRoadmapBounds(page.elements)
        })),

        updatedAt: Date.now()
      };

      // Update ref immediately.
      documentRef.current = updated;

      // Update React state.
      setDocument(updated);

      setDirty(true);
    },
    []
  );

  const setCollaboration = useCallback(
    async (collaboration: DocumentModel["collaboration"]) => {
      const current = documentRef.current;
      if (!current) return;

      const updated: DocumentModel = {
        ...current,
        collaboration,
        updatedAt: Date.now()
      };
      documentRef.current = updated;
      setDocument(updated);
      setDirty(false);
      setSaveStatus("saving");

      try {
        await saveDocument(updated);
        if (documentRef.current === updated) {
          setSaveStatus("saved");
        }
      } catch (saveError) {
        console.error("Saving collaboration metadata failed:", saveError);
        if (documentRef.current === updated) {
          setDirty(true);
          setSaveStatus("error");
        }
        throw saveError;
      }
    },
    []
  );

  // ==========================================
  // ADD ELEMENT
  // ==========================================

  const addElement = useCallback(
    (
      pageId: string,
      element: DocumentElement
    ) => {
      const current = documentRef.current;

      if (!current) return;

      const pages = current.pages.map((page) => {
        if (page.id !== pageId) {
          return page;
        }

        return {
          ...page,

          elements: [
            ...page.elements,
            prepareElementForDocument(current, element)
          ]
        };
      });

      commit({
        ...current,
        pages
      });
    },
    [commit]
  );

  const addElements = useCallback(
    (
      pageId: string,
      elementsToAdd: DocumentElement[]
    ) => {
      const current = documentRef.current;

      if (!current || elementsToAdd.length === 0) return;

      const preparedElements = elementsToAdd.map((element) =>
        prepareElementForDocument(current, element)
      );
      const pages = current.pages.map((page) =>
        page.id === pageId
          ? {
              ...page,
              elements: [...page.elements, ...preparedElements]
            }
          : page
      );

      commit({
        ...current,
        pages
      });
    },
    [commit]
  );

  const linkElements = useCallback(
    (firstElementId: string, secondElementId: string) => {
      const current = documentRef.current;
      if (!current) return;

      const next = connectDocumentElements(
        current,
        firstElementId,
        secondElementId
      );

      if (next !== current) commit(next);
    },
    [commit]
  );

  const unlinkElements = useCallback(
    (firstElementId: string, secondElementId: string) => {
      const current = documentRef.current;
      if (!current) return;

      const next = disconnectDocumentElements(
        current,
        firstElementId,
        secondElementId
      );

      if (next !== current) commit(next);
    },
    [commit]
  );



  // ==========================================
// UPDATE ELEMENT
// ==========================================

const updateElement = useCallback(
  (
    pageId: string,
    elementId: string,
    changes: Partial<DocumentElement>
  ) => {
    const current = documentRef.current;

    if (!current) return;

    let changed = false;

    const pages = current.pages.map((page) => {
      if (page.id !== pageId) {
        return page;
      }

      const target = page.elements.find(
        (element) => element.id === elementId
      );

      if (!target || target.locked) {
        return page;
      }

      changed = true;

      return {
        ...page,
        elements: page.elements.map((element) => {
          if (element.id !== elementId) {
            return element;
          }

          return {
            ...element,
            ...changes,
            id: element.id,
            type: element.type
          } as DocumentElement;
        })
      };
    });

    if (!changed) return;

    commit({
      ...current,
      pages
    });
  },
  [commit]
);

  // ==========================================
// UPDATE ONE PAGE BACKGROUND
// ==========================================

const updatePageBackground = useCallback(
  (
    pageId: string,
    background: PageBackground
  ) => {
    const current = documentRef.current;

    if (!current) return;

    let changed = false;

    const pages = current.pages.map((page) => {
      if (page.id !== pageId) {
        return page;
      }

      const previous = page.background;

      const nextBackground: PageBackground = {
  ...previous,
  ...background,

  // Preserve line settings when another
  // background control does not provide them.
  lineStyle:
    background.lineStyle ?? previous.lineStyle
};

if (
  previous.type === nextBackground.type &&
  previous.color === nextBackground.color &&
  previous.imageAttachmentId ===
    nextBackground.imageAttachmentId &&
  areLineStylesEqual(
    previous.lineStyle,
    nextBackground.lineStyle
  )
) {
  return page;
}

      changed = true;

      return {
  ...page,
  background: nextBackground
};
    });

    if (!changed) return;

    commit({
      ...current,
      pages
    });
  },
  [commit]
);

// ==========================================
// UPDATE ALL PAGE BACKGROUNDS
// ==========================================

const updateAllPageBackgrounds = useCallback(
  (background: PageBackground) => {
    const current = documentRef.current;

    if (!current || current.pages.length === 0) {
      return;
    }

    const pages = current.pages.map((page) => {
      const nextBackground: PageBackground = {
        ...page.background,
        ...background,

        lineStyle:
          background.lineStyle ??
          page.background.lineStyle
      };

      return {
        ...page,
        background: nextBackground
      };
    });

    const unchanged = current.pages.every(
      (page, index) => {
        const next = pages[index].background;
        const previous = page.background;

        return (
          previous.type === next.type &&
          previous.color === next.color &&
          previous.imageAttachmentId ===
            next.imageAttachmentId &&
          areLineStylesEqual(
            previous.lineStyle,
            next.lineStyle
          )
        );
      }
    );

    if (unchanged) return;

    commit({
      ...current,
      pages
    });
  },
  [commit]
);

const updatePageScrollExtent = useCallback(
  (pageId: string, scrollExtent: PageScrollExtent) => {
    const current = documentRef.current;
    if (!current) return;

    let changed = false;
    const pages = current.pages.map((page) => {
      if (page.id !== pageId) return page;
      if (
        page.scrollExtent?.horizontal === scrollExtent.horizontal &&
        page.scrollExtent?.vertical === scrollExtent.vertical
      ) {
        return page;
      }

      changed = true;
      return { ...page, scrollExtent };
    });

    if (!changed) return;
    commit({ ...current, pages });
  },
  [commit]
);

const updateAllPageScrollExtents = useCallback(
  (scrollExtent: PageScrollExtent) => {
    const current = documentRef.current;
    if (!current || current.pages.length === 0) return;

    const unchanged = current.pages.every(
      (page) =>
        page.scrollExtent?.horizontal === scrollExtent.horizontal &&
        page.scrollExtent?.vertical === scrollExtent.vertical
    );
    if (unchanged) return;

    commit({
      ...current,
      pages: current.pages.map((page) => ({
        ...page,
        scrollExtent
      }))
    });
  },
  [commit]
);

  // ==========================================
  // MOVE ELEMENT
  // ==========================================

  const moveElement = useCallback(
    (
      pageId: string,
      elementId: string,
      deltaX: number,
      deltaY: number
    ) => {
      const current = documentRef.current;

      if (!current) return;

      if (
        !Number.isFinite(deltaX) ||
        !Number.isFinite(deltaY)
      ) {
        return;
      }

      if (
        Math.abs(deltaX) < 0.1 &&
        Math.abs(deltaY) < 0.1
      ) {
        return;
      }

      let changed = false;

      const pages = current.pages.map((page) => {
        if (page.id !== pageId) {
          return page;
        }

        // Find target element in this page.
        const target = page.elements.find(
          (element) =>
            element.id === elementId
        );

        if (!target || target.locked) {
          return page;
        }

        changed = true;

        const elements = page.elements.map((element) => {
          if (element.id !== elementId) {
            return element;
          }

          return translateElement(
            element,
            deltaX,
            deltaY
          );
        });

        return {
          ...page,
          elements
        };
      });

      if (!changed) return;

      commit({
        ...current,
        pages
      });
    },
    [commit]
  );

    const moveElements = useCallback(
      (
        pageId: string,
        elementIds: string[],
        deltaX: number,
        deltaY: number
      ) => {
        const current = documentRef.current;
        if (
          !current ||
          !Number.isFinite(deltaX) ||
          !Number.isFinite(deltaY) ||
          (Math.abs(deltaX) < 0.1 && Math.abs(deltaY) < 0.1)
        ) {
          return;
        }

        const ids = new Set(elementIds);
        let changed = false;
        const pages = current.pages.map((page) => {
          if (page.id !== pageId) return page;
          let pageChanged = false;
          const elements = page.elements.map((element) => {
            if (!ids.has(element.id) || element.locked) return element;
            changed = true;
            pageChanged = true;
            return translateElement(element, deltaX, deltaY);
          });
          return pageChanged ? { ...page, elements } : page;
        });

        if (changed) commit({ ...current, pages });
      },
      [commit]
    );

    const updateElements = useCallback(
      (pageId: string, updates: DocumentElement[]) => {
        const current = documentRef.current;
        if (!current || updates.length === 0) return;

        const updateById = new Map(
          updates.map((element) => [element.id, element])
        );
        let changed = false;
        const pages = current.pages.map((page) => {
          if (page.id !== pageId) return page;
          let pageChanged = false;
          const elements = page.elements.map((element) => {
            const replacement = updateById.get(element.id);
            if (
              !replacement ||
              element.locked ||
              replacement.type !== element.type
            ) {
              return element;
            }
            changed = true;
            pageChanged = true;
            return replacement;
          });
          return pageChanged ? { ...page, elements } : page;
        });

        if (changed) commit({ ...current, pages });
      },
      [commit]
    );

  // ==========================================
  // DELETE ELEMENT
  // ==========================================

  const deleteElement = useCallback(
    (
      pageId: string,
      elementId: string
    ) => {
      const current = documentRef.current;

      if (!current) return;

      let changed = false;

      const pages = current.pages.map((page) => {
        if (page.id !== pageId) {
          return page;
        }

        const target = page.elements.find(
          (element) =>
            element.id === elementId
        );

        // Missing or locked element.
        if (!target || target.locked) {
          return page;
        }

        changed = true;

        return {
          ...page,

          elements: page.elements.filter(
            (element) =>
              element.id !== elementId
          )
        };
      });

      if (!changed) return;

      commit(pruneDeletedElementLinks({
        ...current,
        pages
      }));
    },
    [commit]
  );

  const deleteElements = useCallback(
    (pageId: string, elementIds: string[]) => {
      const current = documentRef.current;
      if (!current || elementIds.length === 0) return;

      const ids = new Set(elementIds);
      let changed = false;
      const pages = current.pages.map((page) => {
        if (page.id !== pageId) return page;
        let pageChanged = false;
        const elements = page.elements.filter((element) => {
          if (!ids.has(element.id) || element.locked) return true;
          changed = true;
          pageChanged = true;
          return false;
        });
        return pageChanged ? { ...page, elements } : page;
      });

      if (changed) {
        commit(pruneDeletedElementLinks({
          ...current,
          pages
        }));
      }
    },
    [commit]
  );

  // ==========================================
  // ERASE PAGE ELEMENTS
  // ==========================================

  const eraseFromPage = useCallback(
    (
      pageId: string,
      path: InkPoint[],
      radius: number,
      mode: EraserMode
    ) => {
      const current = documentRef.current;

      if (!current || path.length === 0) {
        return;
      }

      let changed = false;

      const pages = current.pages.map((page) => {
        if (page.id !== pageId) {
          return page;
        }

        // Protect locked elements.
        const unlockedElements =
          page.elements.filter(
            (element) => !element.locked
          );

        const lockedElements =
          page.elements.filter(
            (element) => Boolean(element.locked)
          );

        const erasedElements = erasePageElements(
          unlockedElements,
          path,
          radius,
          mode
        );

        if (
          erasedElements === unlockedElements
        ) {
          return page;
        }

        changed = true;

        return {
          ...page,

          elements: [
            ...erasedElements,
            ...lockedElements
          ]
        };
      });

      if (!changed) return;

      commit(pruneDeletedElementLinks({
        ...current,
        pages
      }));
    },
    [commit]
  );

  // ==========================================
  // ADD NEW PAGE
  // ==========================================

  const addPage = useCallback(() => {
    const current = documentRef.current;

    if (!current) return;

    const lastPage =
      current.pages[current.pages.length - 1];

    const page: DocumentPage = {
      id: nanoid(),

      pageNumber: current.pages.length + 1,

      background: lastPage
        ? { ...lastPage.background }
        : {
            type: "plain",
            color: "#FFFFFF"
          },

      elements: []
    };

    commit({
      ...current,

      pages: [
        ...current.pages,
        page
      ]
    });
  }, [commit]);

  const appendPages = useCallback((newPages: DocumentPage[]) => {
    const current = documentRef.current;
    if (!current || !newPages.length) return;
    const pages = [...current.pages, ...newPages].map((page, index) => ({ ...page, pageNumber: index + 1 }));
    commit({ ...current, pages });
  }, [commit]);

  const movePage = useCallback((pageId: string, targetIndex: number) => {
    const current = documentRef.current;
    if (!current) return;
    const pages = [...current.pages];
    const currentIndex = pages.findIndex((page) => page.id === pageId);
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= pages.length || currentIndex === targetIndex) return;
    const [page] = pages.splice(currentIndex, 1);
    pages.splice(targetIndex, 0, page);
    commit({ ...current, pages: pages.map((item, index) => ({ ...item, pageNumber: index + 1 })) });
  }, [commit]);

  const deletePage = useCallback((pageId: string) => {
    const current = documentRef.current;
    if (!current || current.pages.length <= 1) return false;
    const pages = current.pages.filter((page) => page.id !== pageId).map((page, index) => ({ ...page, pageNumber: index + 1 }));
    if (pages.length === current.pages.length) return false;
    commit(pruneDeletedElementLinks({ ...current, pages }));
    return true;
  }, [commit]);

  // ==========================================
  // UNDO
  // ==========================================

  const undo = useCallback(() => {
    const current = documentRef.current;

    const history = pastRef.current;

    if (!current || history.length === 0) {
      return;
    }

    const previous =
      history[history.length - 1];

    const nextPast = history.slice(0, -1);

    const nextFuture = [
      ...futureRef.current,
      current
    ];

    pastRef.current = nextPast;

    futureRef.current = nextFuture;

    setPast(nextPast);

    setFuture(nextFuture);

    const restored: DocumentModel = {
      ...previous,

      updatedAt: Date.now()
    };

    documentRef.current = restored;

    setDocument(restored);

    setDirty(true);
  }, []);

  // ==========================================
  // REDO
  // ==========================================

  const redo = useCallback(() => {
    const current = documentRef.current;

    const history = futureRef.current;

    if (!current || history.length === 0) {
      return;
    }

    const next = history[history.length - 1];

    const nextFuture = history.slice(0, -1);

    const nextPast = [
      ...pastRef.current,
      current
    ].slice(-80);

    pastRef.current = nextPast;

    futureRef.current = nextFuture;

    setPast(nextPast);

    setFuture(nextFuture);

    const restored: DocumentModel = {
      ...next,

      updatedAt: Date.now()
    };

    documentRef.current = restored;

    setDocument(restored);

    setDirty(true);
  }, []);

  // ==========================================
  // RETURN EDITOR API
  // ==========================================

  return {
    document,

    loading,
    error,
    saveStatus,
    setCollaboration,

    canUndo: past.length > 0,
    canRedo: future.length > 0,

    addElement,
    addElements,
    updateElement,
    linkElements,
    unlinkElements,

    updatePageBackground,

updateAllPageBackgrounds,

    updatePageScrollExtent,
    updateAllPageScrollExtents,

    moveElement,
    moveElements,
    updateElements,

    deleteElement,
    deleteElements,

    eraseFromPage,

    addPage,
    appendPages,
    movePage,
    deletePage,

    undo,

    redo
  };
}
