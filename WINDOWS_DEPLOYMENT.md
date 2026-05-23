# Windows 前端部署手册

适用环境：Windows 服务器没有 Docker。前端是 Vite 构建后的静态文件，可部署到 IIS、Nginx Windows、Apache 或任意静态文件服务。

## 1. 部署方式选择

推荐方式：

- Windows 上有 Node.js：直接运行本项目的 PowerShell 脚本构建并复制到部署目录。
- Windows 上没有 Node.js：在开发机执行 `npm run build:prod`，把 `dist` 目录复制到 Windows，再用脚本 `-UseExistingDist` 发布到目标目录。

## 2. 环境要求

如在 Windows 上构建：

- Node.js 20 或更高版本
- npm
- 能访问后端地址，例如 `http://localhost:8080/api`

如只部署已有 `dist`：

- IIS、Nginx Windows、Apache 或其他静态文件服务即可。

## 3. 一键构建并复制

在 PowerShell 中进入前端项目目录：

```powershell
cd D:\deploy\sjtu_crm_frontend
.\scripts\deploy-windows.ps1 `
  -ApiBaseUrl "http://localhost:8080/api" `
  -InstallDir "D:\sjtu-crm\frontend"
```

如果后端在局域网机器上，例如 `192.168.1.20:8080`：

```powershell
.\scripts\deploy-windows.ps1 `
  -ApiBaseUrl "http://192.168.1.20:8080/api" `
  -InstallDir "D:\sjtu-crm\frontend"
```

如果已经准备好 `dist`，不想在 Windows 上安装依赖：

```powershell
.\scripts\deploy-windows.ps1 `
  -UseExistingDist `
  -ApiBaseUrl "http://192.168.1.20:8080/api" `
  -InstallDir "D:\sjtu-crm\frontend"
```

脚本会：

1. 安装依赖或使用已有依赖。
2. 执行类型检查。
3. 按 `ApiBaseUrl` 构建静态文件。
4. 将 `dist` 复制到 `InstallDir`。
5. 生成 IIS 可用的 `web.config`。

## 4. IIS 部署

1. 启用 IIS。
2. 新建网站或应用，物理路径指向 `D:\sjtu-crm\frontend`。
3. 绑定端口，例如 `8088`。
4. 如果需要刷新任意路径都回到前端页面，安装 IIS URL Rewrite 模块；脚本已经生成 `web.config`。
5. 浏览器访问：

```text
http://localhost:8088
```

## 5. 后端 CORS 配置

前端地址必须加入后端 `CorsAllowedOrigins`。

例如前端是：

```text
http://localhost:8088
```

后端启动脚本应包含：

```powershell
-CorsAllowedOrigins "http://localhost:8088"
```

如果前端通过局域网访问：

```text
http://192.168.1.20:8088
```

后端也必须使用同一个地址：

```powershell
-CorsAllowedOrigins "http://192.168.1.20:8088"
```

## 6. 常见问题

- 页面能打开但接口失败：检查构建时的 `-ApiBaseUrl` 是否正确。
- 浏览器报跨域：检查后端 `-CorsAllowedOrigins` 是否精确匹配前端访问地址。
- IIS 刷新页面 404：安装 URL Rewrite 模块，确认 `web.config` 已复制到部署目录。
- 修改后端地址后仍访问旧接口：重新运行前端脚本，因为 API 地址在构建阶段写入静态包。
