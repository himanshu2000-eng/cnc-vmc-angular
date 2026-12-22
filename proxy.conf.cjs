// Only forward panel endpoints to the local CNC/VMC API.
module.exports = {
  '^/api/(?:browser-auth/|admin-dashboard-stats$|audit-logs/list|(?:get|create|update|delete|record|set|renew|save)-(?!(?:cache|query)(?:/|$)))': {
    target: process.env.NEXORA_API_TARGET || 'http://127.0.0.1:8000',
    changeOrigin: true,
    rewrite: path => path.replace(/^\/api/, ''),
    pathRewrite: { '^/api': '' },
  },
};
