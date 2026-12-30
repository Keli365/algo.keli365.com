# Algo Lab（algo.keli365.com）

100% 原创的交互式数据结构与算法可视化微课站。用纯数学驱动的 2.5D 等距舞台把抽象的运行过程拆成可以亲手拨动的步骤：暖纸 / 深曜双主题、中英双语、C++ / Python 代码行同步、课末概念小测与进度追踪。

## 特性

- **14 章完整学习路线**：前 4 章共 16 节完整互动课（每节 6–8 个真实驱动步骤），第 5–14 章为可展开的章节规划，方便二次开发扩充。
- **4 套原创等距场景渲染器**：复杂度工作量柱阵（含可拖动 `n` 滑动条）、内存地址槽与链表指针、三维栈塔与循环队列、经典排序柱阵。
- **纯数学等距投影引擎** `src/engine/iso.ts`：`isoProject`、`isoBox`、`isoArcPath`、`isoArrow`，无第三方图形库。
- **双主题 + 双语**：`localStorage` 记忆，未设置时跟随系统 `prefers-color-scheme`；默认简体中文，一键切换英文。
- **实时状态监视 + 代码同步**：变量与 `ops / comparisons / swaps / memory` 变化脉冲高亮；C++ / Python 语法着色随当前步骤自动定位执行行。
- **轻量产物**：React 19 + Vite + 原生 CSS Variables，无 UI 组件库、无高亮库。

## 本地开发

环境：Node.js ≥ 20、pnpm 10（本机 `F:\Github\.pnpm-store` 已就绪）。

```bash
cd F:\Github\algo.keli365.com
pnpm install --frozen-lockfile
pnpm dev              # http://localhost:5173
pnpm check            # typecheck + test + build
pnpm preview          # 预览 dist/ 静态产物
```

## 路由

Hash 路由，刷新不 404，支持浏览器前进 / 后退：

- `#/` → 自动规范到 `#/big-o/1`
- `#/<chapterSlug>/<lessonIndex>`，例如 `#/memory-lists/3`、`#/sorting/4`
- 非法路径优雅兜底到第一课

## 扩展新课

见 [docs/ADD_LESSON.md](docs/ADD_LESSON.md)：包含新增一节课的完整数据结构清单、场景状态类型说明与自定义等距场景渲染器写法。

## 部署到 Vercel + `algo.keli365.com`

1. 将本目录推送至 GitHub 仓库（本工作区默认不执行远端推送）。
2. 在 Vercel 导入该仓库，Framework Preset 选择 **Vite**；`vercel.json` 已固定：
   - `installCommand: pnpm install --frozen-lockfile`（与 `pnpm-lock.yaml` 一致）
   - `buildCommand: pnpm run build`
   - `outputDirectory: dist`
   - 安全头：`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Strict-Transport-Security`、`Permissions-Policy`、严格 `Content-Security-Policy`（`script-src 'self'`，无任何内联脚本），`/assets/(.*)` 为 immutable 缓存。
3. 在 Vercel 项目 Settings → Domains 绑定 `algo.keli365.com`，并按提示配置 DNS。
4. 发布后用浏览器确认主题切换、双语切换、代码面板与全部 4 套舞台无 CSP 报错与白屏。

## 许可证

MIT © 2026 Keli365，详见 [LICENSE](LICENSE)。
