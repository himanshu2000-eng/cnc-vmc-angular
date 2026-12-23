// Forward the API contracts and shop-floor WebSocket to the local Nexora API.
module.exports = {
  '^/api': {
    target: process.env.NEXORA_API_TARGET || 'http://127.0.0.1:8000',
    changeOrigin: true,
    ws: true,
    rewrite: path => path.replace(/^\/api/, ''),
    pathRewrite: { '^/api': '' },
  },
};
