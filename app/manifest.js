// "Add to Home Screen" details
export default function manifest() {
  return {
    name: "Alerted — your year in alerts",
    short_name: "Alerted",
    description: "Your bank statement as a Wrapped-style story. Nothing leaves your device.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d0d12",
    theme_color: "#0d0d12",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
