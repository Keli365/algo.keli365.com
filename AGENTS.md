# Algo Lab 本仓开发规范

## 边界

- 本仓 `F:\Github\algo.keli365.com` 是 `algo.keli365.com` 的唯一源码真源；禁止直接修改 `F:\AI-Native` 或其它 `F:\Github` 子仓。
- 100% 原创源码、图解引擎与课程数据；不引入第三方 UI 组件库、语法高亮库或图形库。
- 不执行 `git push` 或远端部署命令，除非 Owner 明确授权；推送前必须 `pnpm check` 全绿。

## 技术约定

- Vite + React 19 + TypeScript `strict`，原生现代 CSS（CSS Custom Properties）。
- 包管理器固定 `pnpm`（`pnpm-lock.yaml` 与 `vercel.json` 的 `installCommand` 一致）。
- 路由为 Hash 路由：`#/<chapterSlug>/<lessonIndex>`，刷新不 404，前进 / 后退同步。
- 主题与语言持久化键：`algolab:theme`、`algolab:lang`、`algolab:progress`、`algolab:code-lang`；`public/theme-init.js` 与 React 同步这些键。
- `vercel.json` 的 CSP 为 `script-src 'self'`，**严禁新增内联 `<script>` 或内联事件属性**，否则上线白屏。
- 所有面向学习者的文案、讲解、测验均需中英双语；新增内容参见 `docs/ADD_LESSON.md`。

## 检查命令

```bash
pnpm install --frozen-lockfile   # 严格按锁文件安装
pnpm run typecheck               # tsc --noEmit，零错误
pnpm run test                    # vitest run：投影数学、16 课数据、路由
pnpm run build                   # vite build，产出 dist/
pnpm run check                   # 顺序执行上述三项
pnpm run preview                 # 本地静态预览 dist/
```

## 交付自检

1. `pnpm check` 全绿，无构建告警；
2. 浏览器实测浅/暗主题、中英切换、步进播放、键盘快捷键、进度持久化、移动端抽屉；
3. 预览服务器探测完成后立即关闭，不残留后台进程；
4. 临时 QA 文件用完即清（全盘临时区规则见 `F:\AI-Native\AGENTS.md`）。
