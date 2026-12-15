
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from "react";

import {
  Plus,
 
  MoreVertical,
  GripVertical,
  ChevronDown,
  ChevronLeft,
  Trash2,
  Settings2,
  X,
  Palette,
  Tags
} from "lucide-react";

import type {
  DiagramElement as DiagramModel,
  DiagramNode,
  DiagramEdge,
  DocumentElement
} from "../../documents/models/element.types";

import type {
  TreeDiagramSettings,
  TreeDiagramDesignId,
  TreeDiagramColorId,
  TreeDiagramDirection,
  TreeDiagramLineStyle
} from "../models/treeDiagram.types";

import {
  TREE_DESIGNS,
  TREE_PALETTES,
  getTreePalette
} from "../constants/treeDiagramStyles";

import {
  calculateTreeLayout,
  getTreeSettings,
  fitTreeDiagram,
  addTreeChild,
  removeTreeSubtree,
  toggleTreeNode
} from "../services/treeDiagramUtils";

import styles from "./TreeDiagramElement.module.css";

interface TreeDiagramElementProps {
  element: DiagramModel;
  pageId: string;

  pageWidth: number;
  pageHeight: number;

  getPageRect: () => DOMRect | null;

  onUpdate: (
    pageId: string,
    elementId: string,
    changes: Partial<DocumentElement>
  ) => void;

  onMove: (
    pageId: string,
    elementId: string,
    deltaX: number,
    deltaY: number
  ) => void;

  onDelete: (
    pageId: string,
    elementId: string
  ) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  pageRect: DOMRect;
}

export function TreeDiagramElement({
  element,
  pageId,
  pageWidth,
  pageHeight,
  getPageRect,
  onUpdate,
  onMove,
  onDelete
}: TreeDiagramElementProps) {
  const rootRef = useRef<HTMLElement>(null);
  const dragRef = useRef<DragState | null>(null);

  const [nodes, setNodes] = useState(
    element.nodes
  );

  const [edges, setEdges] = useState(
    element.edges
  );

  const [settings, setSettings] =
    useState<TreeDiagramSettings>(
      getTreeSettings(element)
    );

  const [selected, setSelected] =
    useState(false);

  const [selectedNodeId, setSelectedNodeId] =
    useState<string | null>(null);

  const [menuOpen, setMenuOpen] =
    useState(false);

  const [settingsOpen, setSettingsOpen] =
    useState(false);

  const [branchLabelsOpen, setBranchLabelsOpen] =
    useState(false);

  const [dragOffset, setDragOffset] =
    useState({ x: 0, y: 0 });

  // ----------------------------------------
  // SYNC DOCUMENT DATA
  // ----------------------------------------

  useEffect(() => {
    setNodes(element.nodes);
    setEdges(element.edges);
    setSettings(getTreeSettings(element));
  }, [
    element.nodes,
    element.edges,
    element.settings
  ]);

  // ----------------------------------------
  // CLOSE WHEN CLICKING OUTSIDE
  // ----------------------------------------

  useEffect(() => {
    const handleOutsidePointer = (
      event: PointerEvent
    ) => {
      const root = rootRef.current;
      const target = event.target;

      if (
        root &&
        target instanceof Node &&
        !root.contains(target)
      ) {
        setSelected(false);
        setMenuOpen(false);
        setSettingsOpen(false);
        setSelectedNodeId(null);
      }
    };

    document.addEventListener(
      "pointerdown",
      handleOutsidePointer,
      true
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsidePointer,
        true
      );
    };
  }, []);

  // ----------------------------------------
  // COMPUTE TREE LAYOUT
  // ----------------------------------------

  const workingDiagram = useMemo(
    () => ({
      ...element,
      nodes,
      edges,
      settings
    }),
    [element, nodes, edges, settings]
  );

  const layout = useMemo(
    () => calculateTreeLayout(workingDiagram),
    [workingDiagram]
  );

  const palette = getTreePalette(
    settings.colorId
  );

  const connectorDash =
    settings.lineStyle === "dashed"
      ? "9 6"
      : settings.lineStyle === "dotted"
        ? "2 5"
        : undefined;

  const canvasStyle = {
    width: `${layout.width}px`,
    height: `${layout.height}px`,

    "--tree-node-bg": palette.nodeBackground,
    "--tree-node-border": palette.nodeBorder,
    "--tree-node-text": palette.nodeText,
    "--tree-connector": palette.connector,
    "--tree-branch-bg": palette.branchBackground,
    "--tree-accent": palette.accent,
    "--tree-shadow": palette.shadow
  } as CSSProperties;

  // ----------------------------------------
  // SAVE GRAPH AND UPDATE DIMENSIONS
  // ----------------------------------------

  const commitGraph = (
    nextNodes: DiagramNode[],
    nextEdges: DiagramEdge[],
    nextSettings: TreeDiagramSettings
  ) => {
    const updated = fitTreeDiagram({
      ...element,
      nodes: nextNodes,
      edges: nextEdges,
      settings: nextSettings
    });

    onUpdate(
      pageId,
      element.id,
      {
        nodes: nextNodes,
        edges: nextEdges,
        settings: nextSettings,
        size: updated.size
      }
    );
  };

  // ----------------------------------------
  // NODE LABEL
  // ----------------------------------------

  const changeNodeLabel = (
    nodeId: string,
    label: string
  ) => {
    setNodes((current) =>
      current.map((node) =>
        node.id === nodeId
          ? { ...node, label }
          : node
      )
    );
  };

  const saveNodeLabels = () => {
    commitGraph(nodes, edges, settings);
  };

  // ----------------------------------------
  // BRANCH LABEL
  // ----------------------------------------

  const changeEdgeLabel = (
    edgeId: string,
    label: string
  ) => {
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? { ...edge, label }
          : edge
      )
    );
  };

  const saveEdgeLabels = () => {
    commitGraph(nodes, edges, settings);
  };

  // ----------------------------------------
  // SELECT NODE
  // ----------------------------------------

  const selectNode = (nodeId: string) => {
    setSelected(true);
    setSelectedNodeId(nodeId);
    setMenuOpen(false);
  };

  const selectedNode = nodes.find(
    (node) => node.id === selectedNodeId
  ) ?? null;

  // ----------------------------------------
  // ADD CHILD
  // ----------------------------------------

  const handleAddChild = () => {
    const parentId =
      selectedNodeId ?? nodes[0]?.id;

    if (!parentId || nodes.length >= 250) {
      return;
    }

    const updated = addTreeChild(
      workingDiagram,
      parentId,
      "گره جدید",
      "نام شاخه"
    );

    setNodes(updated.nodes);
    setEdges(updated.edges);
    setSettings(getTreeSettings(updated));

    commitGraph(
      updated.nodes,
      updated.edges,
      getTreeSettings(updated)
    );

    const child = updated.nodes[
      updated.nodes.length - 1
    ];

    setSelectedNodeId(child?.id ?? parentId);
    setSelected(true);
    setMenuOpen(false);
    setBranchLabelsOpen(true);
  };

  // ----------------------------------------
  // EXPAND / COLLAPSE
  // ----------------------------------------

  const handleToggleNode = (
    nodeId: string
  ) => {
    const updated = toggleTreeNode(
      workingDiagram,
      nodeId
    );

    setNodes(updated.nodes);

    commitGraph(
      updated.nodes,
      edges,
      settings
    );
  };

  // ----------------------------------------
  // DELETE BRANCH
  // ----------------------------------------

  const handleDeleteNode = () => {
    if (!selectedNodeId) return;

    const parentEdge = edges.find(
      (edge) => edge.target === selectedNodeId
    );

    // Root deletion removes the full diagram.
    if (!parentEdge) {
      onDelete(pageId, element.id);
      return;
    }

    const updated = removeTreeSubtree(
      workingDiagram,
      selectedNodeId
    );

    setNodes(updated.nodes);
    setEdges(updated.edges);

    commitGraph(
      updated.nodes,
      updated.edges,
      settings
    );

    setSelectedNodeId(parentEdge.source);
    setMenuOpen(false);
  };

  // ----------------------------------------
  // SETTINGS
  // ----------------------------------------

  const updateSettings = (
    changes: Partial<TreeDiagramSettings>
  ) => {
    const nextSettings = {
      ...settings,
      ...changes
    };

    setSettings(nextSettings);

    commitGraph(
      nodes,
      edges,
      nextSettings
    );
  };

  // ----------------------------------------
  // WHOLE DIAGRAM DRAG
  // ----------------------------------------

  const handleDragStart = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (
      event.target instanceof Element &&
      event.target.closest("button, input, textarea, select")
    ) {
      return;
    }

    if (
      event.pointerType === "mouse" &&
      event.button !== 0
    ) {
      return;
    }

    const pageRect = getPageRect();

    if (!pageRect) return;

    event.preventDefault();
    event.stopPropagation();

    event.currentTarget.setPointerCapture(
      event.pointerId
    );

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pageRect
    };
  };

  const handleDragMove = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;

    if (
      !drag ||
      drag.pointerId !== event.pointerId
    ) {
      return;
    }

    setDragOffset({
      x: event.clientX - drag.startX,
      y: event.clientY - drag.startY
    });
  };

  const handleDragEnd = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;

    if (
      !drag ||
      drag.pointerId !== event.pointerId
    ) {
      return;
    }

    const deltaX =
      (
        (event.clientX - drag.startX) /
        drag.pageRect.width
      ) * pageWidth;

    const deltaY =
      (
        (event.clientY - drag.startY) /
        drag.pageRect.height
      ) * pageHeight;

    dragRef.current = null;

    setDragOffset({
      x: 0,
      y: 0
    });

    if (
      Math.abs(deltaX) > 0.5 ||
      Math.abs(deltaY) > 0.5
    ) {
      onMove(
        pageId,
        element.id,
        deltaX,
        deltaY
      );
    }

    try {
      event.currentTarget.releasePointerCapture(
        event.pointerId
      );
    } catch {
      // Pointer already released.
    }
  };

  // ----------------------------------------
  // RENDER
  // ----------------------------------------

  return (
    <article
      ref={rootRef}
      className={`${styles.root} ${
        selected ? styles.selected : ""
      }`}
      data-design={settings.designId}
      style={{
        ...canvasStyle,

        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
        setSelected(true);
      }}
      onClick={(event) => {
        event.stopPropagation();
        setSelected(true);
      }}
    >
      {/* SELECTED TOOLBAR */}

      {selected && (
        <div className={styles.toolbar}>
          <div
            className={styles.dragHandle}
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
            title="جابه‌جایی کل نمودار"
          >
            <GripVertical size={17} />
          </div>

          <span className={styles.toolbarTitle}>
            {element.title ?? "نمودار درختی"}
          </span>

          <button
            type="button"
            className={styles.addBranchButton}
            onClick={handleAddChild}
            disabled={nodes.length >= 250}
            title="افزودن زیرشاخه به گره انتخاب‌شده"
          >
            <Plus size={15} />
            شاخه
          </button>

          <button
            type="button"
            className={`${styles.toolbarButton} ${
              branchLabelsOpen ? styles.toolbarButtonActive : ""
            }`}
            onClick={() =>
              setBranchLabelsOpen((open) => !open)
            }
            aria-label={
              branchLabelsOpen
                ? "مخفی کردن نام شاخه‌ها"
                : "نمایش نام شاخه‌ها"
            }
            aria-expanded={branchLabelsOpen}
            title={
              branchLabelsOpen
                ? "مخفی کردن نام شاخه‌ها"
                : "نمایش نام شاخه‌ها"
            }
          >
            <Tags size={16} />
          </button>

          <button
            type="button"
            className={styles.toolbarButton}
            onClick={() => {
              setMenuOpen((value) => !value);
              setSettingsOpen(false);
            }}
            aria-label="گزینه‌های نمودار"
            aria-expanded={menuOpen}
          >
            <MoreVertical size={18} />
          </button>

          <button
            type="button"
            className={styles.toolbarButton}
            onClick={() => {
              setSettingsOpen((value) => !value);
              setMenuOpen(false);
            }}
            title="تنظیمات دقیق نمودار"
            aria-expanded={settingsOpen}
          >
            <Settings2 size={17} />
          </button>
        </div>
      )}

      {/* MENU */}

      {selected && menuOpen && (
        <div
          className={styles.menu}
          onPointerDown={(event) =>
            event.stopPropagation()
          }
          onClick={(event) =>
            event.stopPropagation()
          }
        >
          <strong>مدیریت درخت</strong>

          <button
            type="button"
            onClick={handleAddChild}
            disabled={nodes.length >= 250}
          >
            <Plus size={15} />
            افزودن زیرشاخه
          </button>

          <button
            type="button"
            onClick={handleDeleteNode}
            disabled={!selectedNode}
          >
            <Trash2 size={15} />
            حذف گره انتخاب‌شده
          </button>

          <div className={styles.menuDivider} />

          <span className={styles.menuInfo}>
            {nodes.length.toLocaleString("fa-IR")} گره
            {" · "}
            {edges.length.toLocaleString("fa-IR")} ارتباط
          </span>
        </div>
      )}

      {/* SETTINGS PANEL */}

      {selected && settingsOpen && (
        <div
          className={styles.settingsPanel}
          onPointerDown={(event) =>
            event.stopPropagation()
          }
          onClick={(event) =>
            event.stopPropagation()
          }
        >
          <header className={styles.panelHeader}>
            <strong>تنظیمات نمودار</strong>

            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label="بستن تنظیمات"
            >
              <X size={16} />
            </button>
          </header>

          <div className={styles.settingField}>
            <label>جهت نمایش</label>

            <select
              value={settings.direction}
              onChange={(event) =>
                updateSettings({
                  direction: event.target.value as TreeDiagramDirection
                })
              }
            >
              <option value="vertical">عمودی</option>
              <option value="horizontal">افقی</option>
            </select>
          </div>

          <div className={styles.settingField}>
            <label>عرض خانه‌ها</label>
            <strong>
              {settings.nodeWidth.toLocaleString("fa-IR")} px
            </strong>

            <input
              type="range"
              min="100"
              max="280"
              step="5"
              value={settings.nodeWidth}
              onChange={(event) =>
                updateSettings({
                  nodeWidth: Number(event.target.value)
                })
              }
            />
          </div>

          <div className={styles.settingField}>
            <label>ارتفاع خانه‌ها</label>
            <strong>
              {settings.nodeHeight.toLocaleString("fa-IR")} px
            </strong>

            <input
              type="range"
              min="42"
              max="120"
              step="2"
              value={settings.nodeHeight}
              onChange={(event) =>
                updateSettings({
                  nodeHeight: Number(event.target.value)
                })
              }
            />
          </div>

          <div className={styles.settingField}>
            <label>فاصله افقی شاخه‌ها</label>
            <strong>
              {settings.horizontalGap.toLocaleString("fa-IR")} px
            </strong>

            <input
              type="range"
              min="15"
              max="180"
              step="5"
              value={settings.horizontalGap}
              onChange={(event) =>
                updateSettings({
                  horizontalGap: Number(event.target.value)
                })
              }
            />
          </div>

          <div className={styles.settingField}>
            <label>فاصله عمودی شاخه‌ها</label>
            <strong>
              {settings.verticalGap.toLocaleString("fa-IR")} px
            </strong>

            <input
              type="range"
              min="25"
              max="200"
              step="5"
              value={settings.verticalGap}
              onChange={(event) =>
                updateSettings({
                  verticalGap: Number(event.target.value)
                })
              }
            />
          </div>

          <div className={styles.settingField}>
            <label>ضخامت خطوط اتصال</label>
            <strong>
              {settings.lineWidth.toLocaleString("fa-IR")} px
            </strong>

            <input
              type="range"
              min="0.5"
              max="8"
              step="0.5"
              value={settings.lineWidth}
              onChange={(event) =>
                updateSettings({
                  lineWidth: Number(event.target.value)
                })
              }
            />
          </div>

          <div className={styles.settingField}>
            <label>نوع خط اتصال</label>

            <select
              value={settings.lineStyle}
              onChange={(event) =>
                updateSettings({
                  lineStyle: event.target.value as TreeDiagramLineStyle
                })
              }
            >
              <option value="solid">پیوسته</option>
              <option value="dashed">خط‌چین</option>
              <option value="dotted">نقطه‌ای</option>
            </select>
          </div>

          <div className={styles.settingField}>
            <label>طرح خانه‌ها</label>

            <select
              value={settings.designId}
              onChange={(event) =>
                updateSettings({
                  designId: event.target.value as TreeDiagramDesignId
                })
              }
            >
              {TREE_DESIGNS.map((design) => (
                <option
                  key={design.id}
                  value={design.id}
                >
                  {design.label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.settingField}>
            <label>
              <Palette size={14} />
              رنگ‌بندی
            </label>

            <select
              value={settings.colorId}
              onChange={(event) =>
                updateSettings({
                  colorId: event.target.value as TreeDiagramColorId
                })
              }
            >
              {TREE_PALETTES.map((palette) => (
                <option
                  key={palette.id}
                  value={palette.id}
                >
                  {palette.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* CONNECTIONS */}

      <svg
        className={styles.connections}
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        aria-hidden="true"
      >
        {layout.edges.map(({ edge, path }) => (
          <path
            key={edge.id}
            d={path}
            fill="none"
            stroke={palette.connector}
            strokeWidth={settings.lineWidth}
            strokeDasharray={connectorDash}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>

      {/* BRANCH LABELS */}

      {branchLabelsOpen && layout.edges.map((item) => (
        <input
          key={item.edge.id}
          className={styles.branchLabel}
          style={{
            left: `${item.labelX}px`,
            top: `${item.labelY}px`
          }}
          value={
            edges.find(
              (edge) => edge.id === item.edge.id
            )?.label ?? ""
          }
          onChange={(event) =>
            changeEdgeLabel(
              item.edge.id,
              event.target.value
            )
          }
          onBlur={saveEdgeLabels}
          onPointerDown={(event) =>
            event.stopPropagation()
          }
          onClick={(event) =>
            event.stopPropagation()
          }
          placeholder="نام شاخه..."
          aria-label="نام این ارتباط"
          maxLength={100}
        />
      ))}

      {/* NODES */}

      {layout.nodes.map((item) => {
        const node = nodes.find(
          (entry) => entry.id === item.node.id
        ) ?? item.node;

        const isCurrent =
          selectedNodeId === node.id;

        return (
          <div
            key={node.id}
            className={`${styles.node} ${
              isCurrent ? styles.nodeSelected : ""
            }`}
            data-design={settings.designId}
            style={{
              left: `${item.x}px`,
              top: `${item.y}px`,
              width: `${item.width}px`,
              height: `${item.height}px`
            }}
            onPointerDown={(event) =>
              event.stopPropagation()
            }
            onClick={(event) => {
              event.stopPropagation();
              selectNode(node.id);
            }}
          >
            <textarea
              className={styles.nodeInput}
              value={node.label}
              maxLength={120}
              rows={1}
              onFocus={() => selectNode(node.id)}
              onChange={(event) =>
                changeNodeLabel(
                  node.id,
                  event.target.value
                )
              }
              onBlur={saveNodeLabels}
              onPointerDown={(event) =>
                event.stopPropagation()
              }
              onClick={(event) =>
                event.stopPropagation()
              }
              placeholder="نام گره..."
              aria-label="نام گره"
            />

            {item.hasChildren && (
              <button
                type="button"
                className={styles.collapseButton}
                onPointerDown={(event) =>
                  event.stopPropagation()
                }
                onClick={(event) => {
                  event.stopPropagation();
                  handleToggleNode(node.id);
                }}
                title={
                  node.collapsed
                    ? "نمایش زیرشاخه‌ها"
                    : "مخفی‌کردن زیرشاخه‌ها"
                }
                aria-label={
                  node.collapsed
                    ? "بازکردن زیرشاخه‌ها"
                    : "بستن زیرشاخه‌ها"
                }
              >
                {node.collapsed
                  ? (
                    <>
                      <Plus size={11} />
                      <span>
                        {item.hiddenCount.toLocaleString("fa-IR")}
                      </span>
                    </>
                  )
                  : settings.direction === "vertical"
                    ? <ChevronDown size={14} />
                    : <ChevronLeft size={14} />
                }
              </button>
            )}

            {isCurrent && (
              <span className={styles.nodeMarker} />
            )}
          </div>
        );
      })}
    </article>
  );
}
