# 二次开发指南：新增机械爪课程

16 节互动课统一使用 `ClawWorkbench`。新增课时需要同时提供章节数据和机械爪脚本。章节文件中的 `code`、`steps` 仍供教案与原有测试使用，页面实际播放的完整程序和逐帧快照由 `buildScript(lesson.id)` 提供。

## 机械爪接入清单

1. 按下文补齐课程数据、题目和中英文文案。在 `src/engine/claw/index.ts` 注册相同的课时 ID，扩展相应的 ID 类型。
2. 基础课程参照 `complexity.ts`、`memory.ts`、`stacks.ts`、`queues.ts`，用 `LabDirector` 生成快照。排序课沿用 `timeline.ts` 的 `Director`。两者共用播放时长和游标。
3. 为两种程序的语句添加同名行首锚点，例如 `read|  int value = a[i];` 和 `read|value = a[i]`。`anchoredProgram` 会去掉前缀，分别计算行号并拒绝重复或缺失的锚点。
4. 用 `transfer` 表示夹取、抬升、横移、放下和松开。复制时指定 `copy: true`。在 `onLift` 或 `onDrop` 同步指针与计数，保持落下帧仍由爪持有载荷，松开帧才写入目的槽。
5. 新布局在 `src/components/labCanvas.ts` 定义槽位坐标和标注，复用 `clawCanvas.ts` 的绘制工具。下文的等距场景保留作原教案参考，页面没有旧版视图回退。
6. 在 `tests/clawLessons.test.ts` 或 `tests/clawEngine.test.ts` 补齐帧数、终态和算法不变量。运行 `pnpm run check`，实跑两种语言并在双主题、双语及窄屏下检查代码和画布。

---

## 一、补齐章节数据

### 1. 在对应章节文件里追加 `Lesson`

章节数据位于 `src/data/chapters/` 与 `src/data/roadmap.ts`。每章的 `lessons` 数组按 `index` 递增排列；新增课时后同步更新章内 `index`、全站连续 `number` 与唯一 `id`。开放规划章节时，把对应章节的 `status` 从 `'planned'` 改为 `'ready'`，将 `plan` 内容转成 `lessons`，并保留 `plan: []`。

一个 `Lesson` 必须包含：

| 字段 | 说明 |
|---|---|
| `id` | 全站唯一，约定 `<chapterSlug>-<index>`，例如 `sorting-5` |
| `slug` | 与所属章节 `slug` 一致 |
| `index` / `number` | 章内序号 / 全站序号，均从 1 开始 |
| `title` / `subtitle` / `takeaway` | `L('中文', 'English')` 双语文本 |
| `complexity` | `{ time, space }` 展示用复杂度标签 |
| `sceneKind` | `'complexity' \| 'memory' \| 'stackQueue' \| 'sorting'` |
| `code` | `{ cpp: string[], py: string[] }`，**每行一个数组元素，不带换行符** |
| `steps` | 5–8 个 `LessonStep`；在对应章节的 `lessons` 数组中追加即可，无须改动测试或进度统计 |
| `quiz` | 3–4 个选项，`answer` 为 0 起始下标，`explanation` 双语 |

每个 `LessonStep` 需要：

- `id`：课时内唯一；
- `title` / `description` / `insight`：双语讲解与直觉要点；
- `code: { cpp, py }`：**1 起始行号**，必须分别落在对应语言代码行数范围内，否则自动测试会失败；
- `metrics: { ops, comparisons?, swaps?, memory? }`：监视表数值，`memory` 可用 `L('中文', 'English')` 双语对象或语言无关字符串；
- `vars: StateVar[]`：关键变量，`label` 非空、`value` 可用字符串或 `L(...)` 双语对象，与上一步不同的同名项会脉冲高亮；
- `scene`：与 `sceneKind` 匹配的场景状态（详见下一节）。

### 2. 本地校验

```bash
pnpm run typecheck   # 类型与场景状态严格匹配
pnpm run test        # 校验全部课时双语、步骤数量、代码行号、测验答案、投影数学与路由
pnpm run build
```

`tests/content.test.ts` 会对每节课逐项校验数据完整性与场景状态合法性，包括十六进制地址公式、排序下标范围、循环队列指针范围、高亮代码行不为空白或孤立花括号等；章节数、课时总数、场景覆盖、侧栏文案与进度统计（`totalLessons` / `allLessons`）均动态读取课程数据，**不依赖当前课程规模的固定值**，新增内容只要通过测试就不会破坏工作台与侧栏摘要。

---

## 二、场景状态类型速查

所有状态定义在 `src/types/scene.ts`，按 `mode` 区分同一渲染器内的不同画法：

| `sceneKind` | `mode` | 典型用途 |
|---|---|---|
| `complexity` | `workload` | `O(1)/O(log n)/O(n)/O(n²)` 工作量柱阵（支持 `n` 滑动条） |
| | `lookup` | 直接寻址 / 线性遍历扫描高亮 |
| | `binary` | 二分查找 `low / mid / high` 与折半区间 |
| `memory` | `array` | 连续内存槽、十六进制地址、地址公式、插入/删除搬移 |
| | `resize` | 旧数组 → 新 2× 数组拷贝与迁移弧线 |
| | `linked` | 离散节点、弯曲指针连线、`head / curr / next` 标签 |
| `stackQueue` | `stack` | 三维垂直栈塔、幽灵块、括号匹配 / 调用栈帧 |
| | `queue` | `circular: false` 线性队列（假溢出）/ `true` 环形槽位 |
| `sorting` | `sorting` | 高度柱阵、比较/交换弧线、归位底座、指针与分组底板 |

建议直接参考相邻课时的 `scene` 字段复制微调，保持教学节奏一致。

---

## 三、旧版等距场景渲染器参考（仅用于维护原教案）

如果现有 4 套渲染器无法表达新的视觉隐喻：

1. **在 `src/types/scene.ts` 中新增状态类型**（含判别字段 `mode`），并加入 `SceneState` 联合类型；如需新增 `sceneKind`，同时更新 `src/types/content.ts` 的 `SceneKind`。
2. **新建 `src/components/scenes/YourScene.tsx`**，接收 `{ state, lang }`，返回 `<svg viewBox="0 0 920 540" className="iso-svg">` 及 `StageTop` / `StageCaption` 覆盖层。可复用组件：
   - `src/components/iso/IsoBlock.tsx`：等距六面体，位置与高度经 `useTweenedValue` 在 rAF 中做 ease-out cubic 插值，颜色由 CSS 变量过渡；支持 `tone`、`ghost`、`topLabel`、`frontLabel`、`shadow`、`opacity`。
   - `src/components/iso/IsoChip.tsx`：胶囊标签，用于指针与状态名。
   - `src/components/iso/StageDefs.tsx`：按 `IsoTone` 定义的箭头 marker，配合 `markerEnd="url(#arrow-accent)"`。
   - `src/engine/iso.ts`：`isoProject(x, y, z, scale)`、`isoBox(...)`、`isoArcPath(from, to, opts)`、`isoCurvePoint(...)`、`isoArrow(...)`、`isoProject` 坐标约定为 `+x` 右下、`+y` 左下、`+z` 正上。
3. **在 `src/components/IsometricStage.tsx`** 的分支中接入新渲染器，并在 `sceneTitle` 映射中补上标题。
4. **在 `src/styles/stage.css`** 中如有需要新增 tone 变量（`tokens.css` 浅色/深色成对定义）。
5. **在 `tests/content.test.ts`** 中为新 `sceneKind` / `mode` 增加校验分支，再运行 `pnpm run check`。

### 色板约定

`tone` 可选 `'accent' | 'info' | 'ok' | 'warn' | 'muted' | 'ink' | 'base'`；每个 tone 在 `src/styles/tokens.css` 对应 `--tone-<name>-top / left / right / label` 四个变量（顶面最亮、左面中等、右面最暗），浅色与深色主题各定义一套，切换主题即自动换色，无需在组件里写死颜色。

---

## 四、UI 文案与赞助式约定

- 所有面向学习者的文案都放在 `src/data/ui.ts` 的 `ui.zh` / `ui.en` 中，新增界面元素请同时补齐双语。
- 颜色/间距/圆角统一使用 `tokens.css` 的 CSS Custom Properties，不引入第三方 UI 库。
- `public/theme-init.js` 是防首屏闪烁的静态外链脚本（无内联脚本），修改 `algolab:theme` / `algolab:lang` 键名时需同步更新它。
