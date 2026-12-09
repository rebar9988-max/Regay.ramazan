// Static Tailwind build for production (replaces the Play CDN).
// Default theme on purpose: the previous in-page config never applied (it ran before the deferred CDN
// script), so the live design is built on Tailwind defaults plus the app's own CSS palette.
module.exports = {
  content: ["./src/app.html", "./src/client/**/*.js"],
  theme: { extend: {} },
};
