import type { Chapter } from '../types/content';
import { L } from './helpers';

/**
 * 第 5–14 章：完整学习路线规划。
 * 这些章节在侧栏中以“即将上线”展示，点击可查看规划简介；后续新增课程时，
 * 把 status 改为 'ready' 并填入 lessons 即可（详见 docs/ADD_LESSON.md）。
 */
export const roadmapChapters: Chapter[] = [
  {
    slug: 'trees',
    number: 5,
    title: L('树与二叉树', 'Trees & Binary Trees'),
    tagline: L('从根到叶的分层秩序', 'Layered order from root to leaf'),
    description: L(
      '从树的遍历出发，理解二叉搜索树、堆与平衡树如何把线性查找升级为对数查找。',
      'Start with tree traversals and see how BSTs, heaps, and balanced trees upgrade linear search to logarithmic search.',
    ),
    status: 'planned',
    lessons: [],
    plan: [
      L('树的基本术语与四种遍历（前/中/后/层序）', 'Tree vocabulary and four traversals (pre/in/post/level order)'),
      L('二叉搜索树：查找、插入与删除', 'Binary search trees: search, insert, and delete'),
      L('堆与优先队列：上浮与下沉', 'Heaps and priority queues: sift up and sift down'),
      L('AVL / 红黑树：旋转如何维持平衡', 'AVL / red-black trees: how rotations keep balance'),
    ],
  },
  {
    slug: 'graphs',
    number: 6,
    title: L('图与图遍历', 'Graphs & Traversals'),
    tagline: L('关系构成的世界', 'A world made of relationships'),
    description: L(
      '把城市道路、社交网络与依赖关系抽象成图，用 BFS 与 DFS 系统地走遍每个角落。',
      'Model roads, social networks, and dependencies as graphs, then explore every corner systematically with BFS and DFS.',
    ),
    status: 'planned',
    lessons: [],
    plan: [
      L('图的表示：邻接矩阵与邻接表', 'Graph representations: adjacency matrix vs adjacency list'),
      L('BFS 广度优先搜索与无权最短路', 'BFS and unweighted shortest paths'),
      L('DFS 深度优先搜索与连通分量', 'DFS and connected components'),
      L('拓扑排序与有向无环图', 'Topological sorting and directed acyclic graphs'),
    ],
  },
  {
    slug: 'hashing',
    number: 7,
    title: L('哈希表与集合', 'Hash Tables & Sets'),
    tagline: L('用一次计算找到位置', 'Find the slot with one calculation'),
    description: L(
      '哈希函数把键映射到桶，冲突处理与负载因子决定它能否稳定保持 O(1) 平均查找。',
      'Hash functions map keys to buckets; collision handling and load factor decide whether average lookup stays O(1).',
    ),
    status: 'planned',
    lessons: [],
    plan: [
      L('哈希函数与冲突：为什么不能直接取模了事', 'Hash functions and collisions: why plain modulo is not enough'),
      L('拉链法与开放寻址：两种冲突解决方案', 'Separate chaining and open addressing'),
      L('动态扩容与负载因子', 'Resizing and load factor'),
      L('哈希表的经典应用：计数、去重与前缀和', 'Classic uses: counting, deduplication, and prefix sums'),
    ],
  },
  {
    slug: 'recursion',
    number: 8,
    title: L('递归与回溯', 'Recursion & Backtracking'),
    tagline: L('让函数调用自己', 'Let functions call themselves'),
    description: L(
      '从递归三要素到搜索树剪枝，用调用栈的眼光看懂子集、排列与 N 皇后。',
      'From the three parts of recursion to pruning a search tree—read subsets, permutations, and N-Queens through the call stack.',
    ),
    status: 'planned',
    lessons: [],
    plan: [
      L('递归三要素：终止条件、子问题与返回值', 'Three parts of recursion: base case, subproblem, return value'),
      L('子集与排列：决策树上的选择', 'Subsets and permutations: choices on a decision tree'),
      L('N 皇后与搜索剪枝', 'N-Queens and search pruning'),
      L('记忆化搜索：递归 + 缓存', 'Memoized search: recursion plus caching'),
    ],
  },
  {
    slug: 'divide-conquer',
    number: 9,
    title: L('分治与二分答案', 'Divide & Conquer'),
    tagline: L('把大问题拆到能一眼看穿', 'Split until the answer is obvious'),
    description: L(
      '延续归并排序的分治思路，掌握快速幂、二分答案与分治合并的通用套路。',
      'Continue the divide-and-conquer idea from merge sort: fast powers, binary search on answers, and generic merge patterns.',
    ),
    status: 'planned',
    lessons: [],
    plan: [
      L('分治模板：拆、解、合', 'The divide-and-conquer template: split, solve, combine'),
      L('快速幂：把指数折半', 'Fast exponentiation: halve the exponent'),
      L('二分答案：把最优化变成判定', 'Binary search on answers: optimization via feasibility'),
      L('分治经典：逆序对与最近点对', 'Classics: inversions and closest pair'),
    ],
  },
  {
    slug: 'greedy',
    number: 10,
    title: L('贪心算法', 'Greedy Algorithms'),
    tagline: L('每一步都选眼前最好', 'Take the best local choice every step'),
    description: L(
      '贪心写得快，但难在证明。用区间调度、跳跃游戏与反例练习“敢贪”与“不瞎贪”。',
      'Greedy is quick to write but hard to prove. Practice justified and unjustified greed with interval scheduling, jump games, and counterexamples.',
    ),
    status: 'planned',
    lessons: [],
    plan: [
      L('贪心选择性质与最优子结构', 'Greedy-choice property and optimal substructure'),
      L('区间调度与最小覆盖', 'Interval scheduling and minimum cover'),
      L('跳跃游戏与加油站', 'Jump game and gas station'),
      L('反例与交换论证：如何证明贪心正确', 'Counterexamples and exchange arguments'),
    ],
  },
  {
    slug: 'dp-basics',
    number: 11,
    title: L('动态规划入门', 'Dynamic Programming I'),
    tagline: L('记住算过的，不再重复算', 'Remember results, never recompute'),
    description: L(
      '从状态定义与转移方程出发，用背包问题建立动态规划的第一套肌肉记忆。',
      'Start with state definitions and transitions, then build DP muscle memory through knapsack problems.',
    ),
    status: 'planned',
    lessons: [],
    plan: [
      L('状态、转移与初始化：DP 的三件套', 'State, transition, and initialization'),
      L('0-1 背包：选或不选', '0-1 knapsack: take it or leave it'),
      L('完全背包与滚动数组', 'Unbounded knapsack and rolling arrays'),
      L('记忆化搜索与递推的互相转换', 'Converting between memoization and iteration'),
    ],
  },
  {
    slug: 'dp-advanced',
    number: 12,
    title: L('动态规划进阶', 'Dynamic Programming II'),
    tagline: L('更复杂的状态，更漂亮的优化', 'Richer states, cleaner optimizations'),
    description: L(
      '区间、树形与状态压缩 DP 逐一登场，学会为不同结构设计状态。',
      'Interval, tree, and bitmask DP take the stage—learn to design states for different structures.',
    ),
    status: 'planned',
    lessons: [],
    plan: [
      L('区间 DP：合并石子与最长回文子序列', 'Interval DP: merging stones and longest palindromic subsequence'),
      L('树形 DP：选或不选当前节点', 'Tree DP: choose the node or not'),
      L('状压 DP：用二进制表示集合', 'Bitmask DP: sets as binary numbers'),
      L('单调队列与斜率优化初步', 'Monotonic queue and slope optimization basics'),
    ],
  },
  {
    slug: 'strings',
    number: 13,
    title: L('字符串与模式匹配', 'Strings & Pattern Matching'),
    tagline: L('在文本里寻找模式', 'Finding patterns inside text'),
    description: L(
      '从朴素匹配到 KMP、Trie 与字符串哈希，理解“失配之后该往哪里退”。',
      'From naive matching to KMP, tries, and string hashing—understand where to fall back after a mismatch.',
    ),
    status: 'planned',
    lessons: [],
    plan: [
      L('KMP 与前缀函数：失配时不回头', 'KMP and prefix functions: never backtrack the text'),
      L('Z 函数与扩展 KMP', 'Z-function and extended KMP'),
      L('Trie 字典树：共享前缀', 'Trie: sharing prefixes'),
      L('字符串哈希与冲突风险', 'String hashing and collision risk'),
    ],
  },
  {
    slug: 'advanced',
    number: 14,
    title: L('高阶数据结构', 'Advanced Data Structures'),
    tagline: L('为大规模问题准备的工具箱', 'A toolbox for large-scale problems'),
    description: L(
      '并查集、线段树、树状数组与单调结构：把区间查询与动态维护压到对数甚至常数级。',
      'DSU, segment trees, Fenwick trees, and monotonic structures: push range queries and updates down to logarithmic or constant time.',
    ),
    status: 'planned',
    lessons: [],
    plan: [
      L('并查集：路径压缩与按秩合并', 'Disjoint-set union: path compression and union by rank'),
      L('树状数组：前缀和与单点修改', 'Fenwick tree: prefix sums and point updates'),
      L('线段树：区间查询与懒标记', 'Segment tree: range queries and lazy propagation'),
      L('单调栈与单调队列', 'Monotonic stack and monotonic queue'),
    ],
  },
];
