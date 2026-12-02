// Web app manifest — lets Android/iOS "Add to Home Screen" show the Akira name, icon and colours.
export default function manifest() {
  return {
    name: "Akira Consulting",
    short_name: "Akira",
    description: "Business & HR consulting bridging India and Japan.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
