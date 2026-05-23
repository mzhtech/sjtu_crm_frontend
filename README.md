# sjtu_crm_frontend

上海交通大学 CRM 前端项目。

## 技术栈

- Vite
- Vue 3 + `<script setup>`
- TypeScript strict mode
- Element Plus，已配置组件与 API 按需自动引入
- Sass
- Axios，统一封装在 `src/utils/request.ts`

## 环境配置

复制 `.env.example` 后按实际后端地址调整：

```bash
cp .env.example .env.local
```

常用变量：

- `VITE_API_BASE_URL`: 前端请求基础路径，默认 `/api`
- `VITE_API_TIMEOUT`: 请求超时时间，默认 `15000`
- `VITE_PROXY_TARGET`: 开发环境代理目标，默认 `http://localhost:8080`

## 命令

```bash
npm install
npm run dev
npm run type-check
npm run build
```
