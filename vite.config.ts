import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/inkora/",

  plugins: [
    react(),

    VitePWA({
      registerType: "autoUpdate",

      includeAssets: [
        "apple-touch-icon.png",
        "favicon.svg",
        "inkora-icon.svg",
        "inkora-icon-maskable.svg"
      ],

      manifest: {
        id: "/inkora/",
        start_url: "/inkora/",
        scope: "/inkora/",

        name: "INKORA - Intelligent Workspace",
        short_name: "INKORA",
        description: "فضای یکپارچه یادداشت، گفت‌وگو و مشاوره",

        lang: "fa",
        dir: "rtl",

        theme_color: "#6658E8",
        background_color: "#F7F6F2",

        display: "standalone",
        orientation: "any",

        icons: [
          {
            src: "inkora-icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any"
          },
          {
            src: "inkora-icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any"
          },
          {
            src: "inkora-icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable"
          },
          {
            src: "inkora-icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any"
          }
        ]
      },

      workbox: {
        navigateFallback: "index.html",

        globPatterns: [
          "**/*.{js,mjs,wasm,css,html,svg,png,woff,woff2,ico}"
        ],

        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,

        cleanupOutdatedCaches: true
      }
    })
  ],

  server: {
    host: "0.0.0.0",
    allowedHosts: [
      ".trycloudflare.com"
    ]
  }
});