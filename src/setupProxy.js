const { createProxyMiddleware } = require("http-proxy-middleware");

// `npm start` doesn't run the functions in /api, so it uses the deployed ones.
module.exports = (app) => {
  app.use("/api", createProxyMiddleware({
    target: process.env.API_URL || "https://chrono-capsule.vercel.app",
    changeOrigin: true,
  }));
};
