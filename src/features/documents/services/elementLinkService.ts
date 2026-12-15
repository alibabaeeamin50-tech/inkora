import type {
  DocumentModel
} from "../models/document.types";

import type {
  DocumentElement
} from "../models/element.types";

const ELEMENT_LINK_CODE_PATTERN = /^[1-9]\d{9}$/;

function getRandomDigit(
  bytes: Uint8Array<ArrayBuffer>,
  startIndex: number,
  max: number
): { digit: number; nextIndex: number } {
  const limit = Math.floor(256 / max) * max;
  let index = startIndex;

  while (true) {
    if (index >= bytes.length) {
      globalThis.crypto.getRandomValues(bytes);
      index = 0;
    }

    const value = bytes[index];
    index += 1;

    if (value < limit) {
      return {
        digit: value % max,
        nextIndex: index
      };
    }
  }
}

export function createRandomElementLinkCode(
  existingCodes: ReadonlySet<string>
): string {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error("ساخت کد لینک تصادفی در این مرورگر پشتیبانی نمی‌شود.");
  }

  const bytes = new Uint8Array(new ArrayBuffer(32));

  for (let attempt = 0; attempt < 100; attempt += 1) {
    globalThis.crypto.getRandomValues(bytes);

    const firstDigit = getRandomDigit(bytes, 0, 9);
    let index = firstDigit.nextIndex;
    const digits = [String(firstDigit.digit + 1)];

    while (digits.length < 10) {
      const next = getRandomDigit(bytes, index, 10);
      digits.push(String(next.digit));
      index = next.nextIndex;
    }

    const code = digits.join("");

    if (!existingCodes.has(code)) {
      return code;
    }
  }

  throw new Error("ساخت کد لینک یکتا ناموفق بود. دوباره تلاش کن.");
}

export function isValidElementLinkCode(
  value: string | undefined
): value is string {
  return Boolean(value && ELEMENT_LINK_CODE_PATTERN.test(value));
}

export function ensureElementLinkCodes(
  document: DocumentModel
): DocumentModel {
  const usedCodes = new Set<string>();
  let changed = false;

  const pages = document.pages.map((page) => {
    let pageChanged = false;
    const elements = page.elements.map((element) => {
      const linkCode =
        isValidElementLinkCode(element.linkCode) &&
        !usedCodes.has(element.linkCode)
          ? element.linkCode
          : createRandomElementLinkCode(usedCodes);

      usedCodes.add(linkCode);

      if (linkCode === element.linkCode) {
        return element;
      }

      changed = true;
      pageChanged = true;

      return {
        ...element,
        linkCode
      };
    });

    return pageChanged ? { ...page, elements } : page;
  });

  return changed
    ? {
        ...document,
        pages,
        updatedAt: Date.now()
      }
    : document;
}

export function prepareElementForDocument(
  document: DocumentModel,
  element: DocumentElement
): DocumentElement {
  const existingCodes = new Set(
    document.pages.flatMap((page) =>
      page.elements
        .map((item) => item.linkCode)
        .filter(isValidElementLinkCode)
    )
  );
  const linkCode =
    isValidElementLinkCode(element.linkCode) &&
    !existingCodes.has(element.linkCode)
      ? element.linkCode
      : createRandomElementLinkCode(existingCodes);

  return {
    ...element,
    linkCode,
    linkedElementIds: []
  };
}

export function connectDocumentElements(
  document: DocumentModel,
  firstElementId: string,
  secondElementId: string
): DocumentModel {
  if (firstElementId === secondElementId) return document;

  const elementsById = new Map(
    document.pages.flatMap((page) =>
      page.elements.map((element) => [element.id, element] as const)
    )
  );
  const first = elementsById.get(firstElementId);
  const second = elementsById.get(secondElementId);

  if (!first || !second || first.locked || second.locked) {
    return document;
  }

  if (
    first.linkedElementIds?.includes(secondElementId) &&
    second.linkedElementIds?.includes(firstElementId)
  ) {
    return document;
  }

  const pages = document.pages.map((page) => {
    let pageChanged = false;
    const elements = page.elements.map((element) => {
      if (
        element.id !== firstElementId &&
        element.id !== secondElementId
      ) {
        return element;
      }

      const otherId =
        element.id === firstElementId
          ? secondElementId
          : firstElementId;
      const linkedElementIds = element.linkedElementIds ?? [];

      if (linkedElementIds.includes(otherId)) {
        return element;
      }

      pageChanged = true;

      return {
        ...element,
        linkedElementIds: [...linkedElementIds, otherId]
      };
    });

    return pageChanged ? { ...page, elements } : page;
  });

  return {
    ...document,
    pages
  };
}

export function disconnectDocumentElements(
  document: DocumentModel,
  firstElementId: string,
  secondElementId: string
): DocumentModel {
  let changed = false;
  const pages = document.pages.map((page) => {
    let pageChanged = false;
    const elements = page.elements.map((element) => {
      const otherId =
        element.id === firstElementId
          ? secondElementId
          : element.id === secondElementId
            ? firstElementId
            : null;

      if (
        !otherId ||
        !element.linkedElementIds?.includes(otherId)
      ) {
        return element;
      }

      pageChanged = true;
      changed = true;

      return {
        ...element,
        linkedElementIds: element.linkedElementIds.filter(
          (id) => id !== otherId
        )
      };
    });

    return pageChanged ? { ...page, elements } : page;
  });

  return changed ? { ...document, pages } : document;
}

export function pruneDeletedElementLinks(
  document: DocumentModel
): DocumentModel {
  const existingIds = new Set(
    document.pages.flatMap((page) =>
      page.elements.map((element) => element.id)
    )
  );
  let changed = false;

  const pages = document.pages.map((page) => {
    let pageChanged = false;
    const elements = page.elements.flatMap((element) => {
      if (
        element.type === "roadmap" &&
        (
          !existingIds.has(element.sourceElementId) ||
          !existingIds.has(element.targetElementId)
        )
      ) {
        pageChanged = true;
        changed = true;
        return [];
      }

      if (!element.linkedElementIds?.length) {
        return [element];
      }

      const linkedElementIds = element.linkedElementIds.filter(
        (id) => id !== element.id && existingIds.has(id)
      );

      if (linkedElementIds.length === element.linkedElementIds.length) {
        return [element];
      }

      pageChanged = true;
      changed = true;

      return [{
        ...element,
        linkedElementIds
      }];
    });

    return pageChanged ? { ...page, elements } : page;
  });

  return changed ? { ...document, pages } : document;
}
