# Algo Lab（algo.keli365.com）

用 2D 顶轨机械爪逐步演示数据结构与算法。桌面端左侧常驻 C++ / Python 代码，右侧同步显示动作、计数和变量。移动端先显示舞台和控制栏，再显示代码。

## 特性

- 前 4 章共 16 节互动课，覆盖复杂度与查找、内存与链表、栈与队列、排序。第 5–14 章展示学习规划。
- 课程脚本由 `src/engine/claw/index.ts` 注册。每个微动作保存独立快照和两种语言的执行行，拖动进度条可以回看任意一步。
- 空格播放或暂停，左右方向键单步，R 重播，1–5 切换速度，M 打开目录。
- 默认深海蓝和简体中文。浅色主题、英文界面、代码语言和答对小测的进度均在本机保存。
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

见 [新增课程指南](docs/ADD_LESSON.md)，了解课程数据、代码锚点、机械爪脚本和测试的对应关系。

## 部署到 Vercel + `algo.keli365.com`

1. 将本目录推送至 GitHub 仓库（本工作区默认不执行远端推送）。
2. 在 Vercel 导入该仓库，Framework Preset 选择 **Vite**；`vercel.json` 已固定：
   - `installCommand: pnpm install --frozen-lockfile`（与 `pnpm-lock.yaml` 一致）
   - `buildCommand: pnpm run build`
   - `outputDirectory: dist`
   - 安全头：`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Strict-Transport-Security`、`Permissions-Policy`、严格 `Content-Security-Policy`（`script-src 'self'`，无任何内联脚本），`/assets/(.*)` 为 immutable 缓存。
3. 在 Vercel 项目 Settings → Domains 绑定 `algo.keli365.com`，并按提示配置 DNS。
4. 发布后用浏览器确认主题切换、双语切换、代码面板与 4 章机械爪舞台无 CSP 报错与白屏。

## 许可证

MIT © 2026 Keli365，详见 [LICENSE](LICENSE)。
