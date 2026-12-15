import dynamicIconImports from "lucide-react/dynamicIconImports";

export const ICON_CATEGORIES = [
  {
    id: "general",
    label: "عمومی",
    icons: [
      "home", "user", "users", "settings", "search",
      "bell", "calendar", "clock", "alarm-clock", "map-pin",
      "map", "compass", "globe", "flag", "bookmark",
      "star", "heart", "smile", "message-circle", "mail"
    ]
  },
  {
    id: "learning",
    label: "آموزش و مطالعه",
    icons: [
      "book", "book-open", "library", "graduation-cap", "school",
      "notebook", "pencil", "pen-line", "highlighter", "ruler",
      "calculator", "flask-conical", "microscope", "atom", "brain",
      "dna", "file-text", "clipboard-list", "lightbulb", "languages"
    ]
  },
  {
    id: "health",
    label: "سلامت و پزشکی",
    icons: [
      "stethoscope", "heart-pulse", "activity", "thermometer", "pill",
      "syringe", "hospital", "ambulance", "bone", "eye",
      "ear", "scan", "shield-plus", "droplet", "bandage",
      "wheelchair", "cross", "heart-handshake", "hand-heart", "biohazard"
    ]
  },
  {
    id: "work",
    label: "کار و تجارت",
    icons: [
      "briefcase", "building", "factory", "store", "shopping-bag",
      "shopping-cart", "package", "wallet", "credit-card", "receipt",
      "chart-column", "chart-pie", "trending-up", "presentation", "monitor",
      "laptop", "smartphone", "printer", "file", "folders"
    ]
  },
  {
    id: "creative",
    label: "هنر و خلاقیت",
    icons: [
      "palette", "paintbrush", "brush", "pen-tool", "pencil-ruler",
      "scissors", "image", "camera", "video", "film",
      "music", "headphones", "mic", "speaker", "play",
      "shapes", "crop", "wand-sparkles", "sparkles", "sticker"
    ]
  },
  {
    id: "travel",
    label: "سفر و جغرافیا",
    icons: [
      "car", "bus", "train", "plane", "ship",
      "bike", "truck", "navigation", "route", "tent",
      "mountain", "tree-pine", "sun", "moon", "cloud",
      "umbrella", "snowflake", "sunset", "sunrise", "luggage"
    ]
  },
  {
    id: "nature",
    label: "طبیعت و حیوانات",
    icons: [
      "flower", "flower-2", "trees", "tree-deciduous", "leaf",
      "sprout", "cactus", "waves", "bird", "cat",
      "dog", "rabbit", "turtle", "paw-print", "bug",
      "shell", "squirrel", "worm", "spider", "sunflower"
    ]
  },
  {
    id: "food",
    label: "غذا و آشپزی",
    icons: [
      "coffee", "cup-soda", "chef-hat", "utensils", "apple",
      "cherry", "cake-slice", "pizza", "sandwich", "egg",
      "carrot", "banana", "grapes", "milk", "beef",
      "popsicle", "salad", "cooking-pot", "ice-cream", "fish"
    ]
  },
  {
    id: "technology",
    label: "فناوری و ابزار",
    icons: [
      "wrench", "hammer", "screwdriver", "drill", "cog",
      "cable", "plug", "battery", "zap", "power",
      "lock", "key", "shield", "fingerprint", "wifi",
      "bluetooth", "database", "server", "code", "terminal"
    ]
  },
  {
    id: "symbols",
    label: "نمادها و نشانه‌ها",
    icons: [
      "circle-help", "circle-info", "circle-alert", "circle-check", "circle-x",
      "circle-plus", "circle-minus", "arrow-up", "arrow-down", "arrow-left",
      "arrow-right", "arrow-up-right", "external-link", "link", "paperclip",
      "tag", "pin", "target", "trophy", "award"
    ]
  }
] as const;

export type IconCategoryId =
  (typeof ICON_CATEGORIES)[number]["id"];

export interface IconCatalogItem {
  name: string;
  category: IconCategoryId;
}

const availableNames = new Set(
  Object.keys(dynamicIconImports)
);

const usedNames = new Set<string>();

export const ICON_CATALOG: IconCatalogItem[] =
  ICON_CATEGORIES.flatMap((category) =>
    category.icons
      .filter((name) => {
        if (!availableNames.has(name)) return false;
        if (usedNames.has(name)) return false;

        usedNames.add(name);
        return true;
      })
      .map((name) => ({
        name,
        category: category.id
      }))
  );

export const AVAILABLE_ICON_COUNT =
  ICON_CATALOG.length;