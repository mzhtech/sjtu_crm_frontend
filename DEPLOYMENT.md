# 前端部署说明

前端为 Vue 3 + Vite + Element Plus 单页应用，Nginx 在容器内将 `/api/` 代理到后端 `backend:8080`。

- Dockerfile 位于本目录
- Nginx 配置：`nginx/default.conf`
- 环境示例：`.env.local.example`、`.env.dev.example`、`.env.prod.example`

在完整工作区中使用根目录一键脚本：

```bash
cd /Users/joe/claudetest
./scripts/deploy-local.sh
```

单独构建前端：

```bash
npm run type-check
npm run build:prod
```
