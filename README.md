# BRICK BUSTER ▓ 复古减压打砖块

一个纯前端的复古风格打砖块小游戏，CRT 扫描线 + 霓虹色 + 8-bit 音效，专治压力大。

## 玩法

- `← →` 或 `A / D` 或 鼠标 / 触屏 移动挡板
- `空格` 发球 / 开始
- `P` 暂停
- `M` 静音切换

## 本地运行

直接双击 `index.html`，或：

```bash
npx serve .
```

## 部署 (Cloudflare Pages)

```bash
npx wrangler pages deploy . --project-name=brick-buster
```

## 技术栈

纯 HTML / CSS / Canvas + Web Audio API，无构建步骤、无依赖。
