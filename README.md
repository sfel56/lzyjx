# 蓝奏云解析 · 在线直链工具

一个简约大方的蓝奏云分享链接解析工具，基于小宇API，可直接部署到 Cloudflare Pages。

## 功能

- 粘贴蓝奏云分享链接，一键解析获取下载直链
- 支持提取码（密码）解析
- 复制链接 / 跳转下载
- 深色简约界面，响应式布局

## 本地开发

```bash
npm install
npm run dev
```

## 部署到 Cloudflare Pages

1. 将本仓库导入 Cloudflare Pages（`Workers & Pages` -> `Create application` -> `Pages` -> `Connect to Git`）。
2. 构建设置：
   - 构建命令（Build command）：`npm run build`
   - 构建输出目录（Build output directory）：`dist`
3. 保存并部署，等待构建完成即可通过 `https://<project>.pages.dev` 访问。

## 配置说明

API 密钥与接口地址在 `main.js` 顶部常量中配置：

- `API_URL`：小宇API 蓝奏云解析接口
- `API_KEY`：你的 API 密钥

> 提示：如需隐藏密钥，可改用 Cloudflare Pages Functions 做服务端代理，将密钥放入环境变量。
