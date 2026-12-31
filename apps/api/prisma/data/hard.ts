import { lines, nums, tokens, type ProblemSeedDef } from './types';

function readArray(raw: string): { n: number; arr: number[]; rest: number[] } {
  const t = nums(raw);
  const n = t[0] ?? 0;
  return { n, arr: t.slice(1, 1 + n), rest: t.slice(1 + n) };
}

type TreeNode = { v: number; l: TreeNode | null; r: TreeNode | null };

function buildLevelTree(arr: number[]): TreeNode | null {
  if (!arr.length || arr[0] === -1) return null;
  const root: TreeNode = { v: arr[0]!, l: null, r: null };
  const q: TreeNode[] = [root];
  let idx = 1;
  for (let h = 0; h < q.length && idx < arr.length; h += 1) {
    const cur = q[h]!;
    if (idx < arr.length) {
      if (arr[idx] !== -1) {
        cur.l = { v: arr[idx]!, l: null, r: null };
        q.push(cur.l);
      }
      idx += 1;
    }
    if (idx < arr.length) {
      if (arr[idx] !== -1) {
        cur.r = { v: arr[idx]!, l: null, r: null };
        q.push(cur.r);
      }
      idx += 1;
    }
  }
  return root;
}

export const HARD_PROBLEMS: ProblemSeedDef[] = [
  {
    slug: 'shortest-cycle-in-a-graph',
    title: 'Shortest Cycle in a Graph',
    difficulty: 'HARD',
    tags: ['graphs', 'searching'],
    description:
      'Given an undirected simple graph with `n` vertices (`0..n-1`) and `m` edges, find the length of the shortest cycle, or `-1` if the graph is acyclic.\n\n**Input Format**\n- Line 1: integers `n m`\n- Next `m` lines: `u v`\n\n**Output Format**\nPrint the shortest cycle length or `-1`.',
    constraints: '2 <= n <= 1000\n0 <= m <= 2000',
    editorial:
      'Run BFS from every vertex `s`. Whenever an edge `(u, v)` visits an already-discovered node `v` that is not `parent[u]`, update `best = min(best, dist[u] + dist[v] + 1)`. **Time:** O(n * (n + m)), **Space:** O(n + m).',
    testCases: [
      { input: '7 7\n0 1\n1 2\n2 0\n3 4\n4 5\n5 6\n6 3', expected: '3', isHidden: false },
      { input: '4 2\n0 1\n0 2', expected: '-1', isHidden: false },
      { input: '4 4\n0 1\n1 2\n2 3\n3 0', expected: '4', isHidden: true },
      { input: '5 5\n0 1\n1 2\n2 3\n3 1\n0 4', expected: '3', isHidden: true },
      { input: '5 5\n0 1\n1 2\n2 3\n3 4\n4 0', expected: '5', isHidden: true },
      { input: '6 5\n0 1\n1 2\n2 3\n3 4\n4 5', expected: '-1', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const m = t[1]!;
      const adj: number[][] = Array.from({ length: n }, () => []);
      for (let i = 0; i < m; i += 1) {
        const u = t[2 + 2 * i]!;
        const v = t[3 + 2 * i]!;
        adj[u]!.push(v);
        adj[v]!.push(u);
      }
      let best = Infinity;
      for (let s = 0; s < n; s += 1) {
        const dist = new Int32Array(n).fill(-1);
        const parent = new Int32Array(n).fill(-1);
        dist[s] = 0;
        const q = [s];
        for (let h = 0; h < q.length; h += 1) {
          const u = q[h]!;
          for (const v of adj[u]!) {
            if (dist[v] === -1) {
              dist[v] = dist[u]! + 1;
              parent[v] = u;
              q.push(v);
            } else if (parent[u] !== v) {
              best = Math.min(best, dist[u]! + dist[v]! + 1);
            }
          }
        }
      }
      return best === Infinity ? '-1' : String(best);
    },
  },
  {
    slug: 'trapping-rain-water',
    title: 'Trapping Rain Water',
    difficulty: 'HARD',
    tags: ['arrays', 'stack-and-queue'],
    description:
      'Given an elevation map of `n` non-negative bar heights of width `1`, compute the total amount of rainwater trapped after raining.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint total trapped units of water.',
    constraints: '1 <= n <= 10^5\n0 <= height[i] <= 10^5',
    editorial:
      'Use two pointers maintaining `leftMax` and `rightMax`. Advance whichever side has the smaller bar because its trapped water depends only on its own boundary max. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '12\n0 1 0 2 1 0 1 3 2 1 2 1', expected: '6', isHidden: false },
      { input: '6\n4 2 0 3 2 5', expected: '9', isHidden: false },
      { input: '1\n5', expected: '0', isHidden: true },
      { input: '4\n1 2 3 4', expected: '0', isHidden: true },
      { input: '4\n4 3 2 1', expected: '0', isHidden: true },
      { input: '5\n5 0 2 0 5', expected: '13', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let l = 0;
      let r = arr.length - 1;
      let lMax = 0;
      let rMax = 0;
      let water = 0;
      while (l < r) {
        if (arr[l]! < arr[r]!) {
          if (arr[l]! >= lMax) lMax = arr[l]!;
          else water += lMax - arr[l]!;
          l += 1;
        } else {
          if (arr[r]! >= rMax) rMax = arr[r]!;
          else water += rMax - arr[r]!;
          r -= 1;
        }
      }
      return String(water);
    },
  },
  {
    slug: 'largest-rectangle-in-histogram',
    title: 'Largest Rectangle in Histogram',
    difficulty: 'HARD',
    tags: ['stack-and-queue', 'arrays'],
    description:
      'Given `n` histogram bar heights of width `1`, compute the area of the largest axis-aligned rectangle contained inside the histogram.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` non-negative integers\n\n**Output Format**\nPrint the maximum rectangle area.',
    constraints: '1 <= n <= 10^5\n0 <= heights[i] <= 10^4',
    editorial:
      'Maintain a monotonic increasing stack of bar indices. Append a sentinel height `0`; on pop compute `width = stack.empty ? i : i - stack.top - 1`. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '6\n2 1 5 6 2 3', expected: '10', isHidden: false },
      { input: '2\n2 4', expected: '4', isHidden: false },
      { input: '1\n7', expected: '7', isHidden: true },
      { input: '4\n0 0 0 0', expected: '0', isHidden: true },
      { input: '5\n1 2 3 4 5', expected: '9', isHidden: true },
      { input: '5\n6 2 5 4 5', expected: '12', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      arr.push(0);
      const st: number[] = [];
      let best = 0;
      for (let i = 0; i < arr.length; i += 1) {
        while (st.length && arr[st[st.length - 1]!]! > arr[i]!) {
          const h = arr[st.pop()!]!;
          const w = st.length ? i - st[st.length - 1]! - 1 : i;
          best = Math.max(best, h * w);
        }
        st.push(i);
      }
      return String(best);
    },
  },
  {
    slug: 'sliding-window-maximum',
    title: 'Sliding Window Maximum',
    difficulty: 'HARD',
    tags: ['arrays', 'stack-and-queue'],
    description:
      'Given an array of `n` integers and window size `k`, print the maximum value inside every contiguous window of length `k`.\n\n**Input Format**\n- Line 1: integers `n k`\n- Line 2: `n` integers\n\n**Output Format**\nPrint `n - k + 1` space-separated maximums.',
    constraints: '1 <= k <= n <= 10^5',
    editorial:
      'Use a monotonic decreasing deque of indices. Drop out-of-window indices from the front and smaller values from the back. **Time:** O(n), **Space:** O(k).',
    testCases: [
      { input: '8 3\n1 3 -1 -3 5 3 6 7', expected: '3 3 5 5 6 7', isHidden: false },
      { input: '1 1\n1', expected: '1', isHidden: false },
      { input: '5 5\n4 2 9 1 3', expected: '9', isHidden: true },
      { input: '5 2\n5 4 3 2 1', expected: '5 4 3 2', isHidden: true },
      { input: '6 3\n-5 -2 -9 -1 -4 -3', expected: '-2 -1 -1 -1', isHidden: true },
      { input: '4 1\n10 20 30 40', expected: '10 20 30 40', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const k = t[1]!;
      const arr = t.slice(2, 2 + n);
      const dq: number[] = [];
      let head = 0;
      const out: number[] = [];
      for (let i = 0; i < n; i += 1) {
        while (head < dq.length && dq[head]! <= i - k) head += 1;
        while (dq.length > head && arr[dq[dq.length - 1]!]! <= arr[i]!) dq.pop();
        dq.push(i);
        if (i >= k - 1) out.push(arr[dq[head]!]!);
      }
      return out.join(' ');
    },
  },
  {
    slug: 'minimum-window-substring',
    title: 'Minimum Window Substring',
    difficulty: 'HARD',
    tags: ['strings', 'hashing'],
    description:
      'Find the shortest contiguous substring of `s` that contains every character of `t` (including multiplicities). Print `EMPTY` if none exists.\n\n**Input Format**\n- Line 1: string `s`\n- Line 2: string `t`\n\n**Output Format**\nPrint the minimum window substring or `EMPTY`.',
    constraints: '1 <= |s|, |t| <= 10^5\nIf tied, print the earliest valid window.',
    editorial:
      'Expand `r` tracking how many required characters are satisfied; once valid, contract `l` greedily to minimize length. **Time:** O(|s| + |t|), **Space:** O(alphabet).',
    testCases: [
      { input: 'ADOBECODEBANC\nABC', expected: 'BANC', isHidden: false },
      { input: 'a\naa', expected: 'EMPTY', isHidden: false },
      { input: 'a\na', expected: 'a', isHidden: true },
      { input: 'aaflslflsldkalskaaa\naaa', expected: 'aaa', isHidden: true },
      { input: 'xyz\nab', expected: 'EMPTY', isHidden: true },
      { input: 'abcbda\nabd', expected: 'bda', isHidden: true },
    ],
    solve: (raw) => {
      const [s = '', t = ''] = tokens(raw);
      if (t.length > s.length) return 'EMPTY';
      const need = new Map<string, number>();
      for (const ch of t) need.set(ch, (need.get(ch) ?? 0) + 1);
      let missing = t.length;
      let l = 0;
      let bestStart = 0;
      let bestLen = Infinity;
      for (let r = 0; r < s.length; r += 1) {
        const ch = s[r]!;
        if (need.has(ch)) {
          if (need.get(ch)! > 0) missing -= 1;
          need.set(ch, need.get(ch)! - 1);
        }
        while (missing === 0) {
          if (r - l + 1 < bestLen) {
            bestLen = r - l + 1;
            bestStart = l;
          }
          const lc = s[l]!;
          if (need.has(lc)) {
            need.set(lc, need.get(lc)! + 1);
            if (need.get(lc)! > 0) missing += 1;
          }
          l += 1;
        }
      }
      return bestLen === Infinity ? 'EMPTY' : s.slice(bestStart, bestStart + bestLen);
    },
  },
  {
    slug: 'edit-distance',
    title: 'Edit Distance (Levenshtein)',
    difficulty: 'HARD',
    tags: ['strings', 'dynamic-programming'],
    description:
      'Find the minimum number of single-character insertions, deletions, or replacements needed to convert word `a` into word `b`.\n\n**Input Format**\n- Line 1: word `a`\n- Line 2: word `b`\n\n**Output Format**\nPrint the minimum edit distance.',
    constraints: '1 <= |a|, |b| <= 500',
    editorial:
      '2D DP: if `a[i-1] == b[j-1]` take `dp[i-1][j-1]`, else `1 + min(insert, delete, replace)`. **Time:** O(|a|*|b|), **Space:** O(|b|).',
    testCases: [
      { input: 'horse\nros', expected: '3', isHidden: false },
      { input: 'intention\nexecution', expected: '5', isHidden: false },
      { input: 'same\nsame', expected: '0', isHidden: true },
      { input: 'a\nb', expected: '1', isHidden: true },
      { input: 'kitten\nsitting', expected: '3', isHidden: true },
      { input: 'abc\nabcdef', expected: '3', isHidden: true },
    ],
    solve: (raw) => {
      const [a = '', b = ''] = tokens(raw);
      const m = a.length;
      const n = b.length;
      let prev = Array.from({ length: n + 1 }, (_, j) => j);
      for (let i = 1; i <= m; i += 1) {
        const cur = new Array<number>(n + 1).fill(0);
        cur[0] = i;
        for (let j = 1; j <= n; j += 1) {
          if (a[i - 1] === b[j - 1]) cur[j] = prev[j - 1]!;
          else cur[j] = 1 + Math.min(prev[j]!, cur[j - 1]!, prev[j - 1]!);
        }
        prev = cur;
      }
      return String(prev[n]);
    },
  },
  {
    slug: 'burst-balloons',
    title: 'Burst Balloons',
    difficulty: 'HARD',
    tags: ['dynamic-programming'],
    description:
      'Bursting balloon `i` yields `nums[i-1] * nums[i] * nums[i+1]` coins (out-of-bounds treated as `1`). Maximize total coins collected by bursting all balloons.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` non-negative integers\n\n**Output Format**\nPrint maximum coins.',
    constraints: '1 <= n <= 150\n0 <= nums[i] <= 100',
    editorial:
      'Interval DP choosing which balloon `k` is burst **last** inside `(l, r)`: `dp[l][r] = max(dp[l][k] + val[l]*val[k]*val[r] + dp[k][r])`. **Time:** O(n^3), **Space:** O(n^2).',
    testCases: [
      { input: '4\n3 1 5 8', expected: '167', isHidden: false },
      { input: '2\n1 5', expected: '10', isHidden: false },
      { input: '1\n9', expected: '9', isHidden: true },
      { input: '3\n0 0 0', expected: '0', isHidden: true },
      { input: '3\n3 5 8', expected: '152', isHidden: true },
      { input: '4\n9 76 64 21', expected: '116718', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      const a = [1, ...arr, 1];
      const m = a.length;
      const dp = Array.from({ length: m }, () => new Int32Array(m));
      for (let len = 2; len < m; len += 1) {
        for (let l = 0; l + len < m; l += 1) {
          const r = l + len;
          let best = 0;
          for (let k = l + 1; k < r; k += 1) {
            const coins = dp[l]![k]! + a[l]! * a[k]! * a[r]! + dp[k]![r]!;
            if (coins > best) best = coins;
          }
          dp[l]![r] = best;
        }
      }
      return String(dp[0]![m - 1]);
    },
  },
  {
    slug: 'regular-expression-matching',
    title: 'Regular Expression Matching',
    difficulty: 'HARD',
    tags: ['strings', 'dynamic-programming'],
    description:
      'Match string `s` entirely against pattern `p` supporting `.` (any single character) and `*` (zero or more of the preceding element).\n\n**Input Format**\n- Line 1: string `s`\n- Line 2: pattern `p`\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= |s|, |p| <= 30',
    editorial:
      'DP table `dp[i][j]` = does `s[0..i-1]` match `p[0..j-1]`. Handle `*` by either skipping `x*` (`dp[i][j-2]`) or consuming one matching char (`dp[i-1][j]`). **Time:** O(|s|*|p|), **Space:** O(|s|*|p|).',
    testCases: [
      { input: 'aa\na*', expected: 'true', isHidden: false },
      { input: 'ab\n.*', expected: 'true', isHidden: false },
      { input: 'aa\na', expected: 'false', isHidden: true },
      { input: 'aab\nc*a*b', expected: 'true', isHidden: true },
      { input: 'mississippi\nmis*is*p*.', expected: 'false', isHidden: true },
      { input: 'ab\n.*c', expected: 'false', isHidden: true },
    ],
    solve: (raw) => {
      const [s = '', p = ''] = tokens(raw);
      const m = s.length;
      const n = p.length;
      const dp = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1));
      dp[0]![0] = 1;
      for (let j = 2; j <= n; j += 1) {
        if (p[j - 1] === '*') dp[0]![j] = dp[0]![j - 2]!;
      }
      for (let i = 1; i <= m; i += 1) {
        for (let j = 1; j <= n; j += 1) {
          if (p[j - 1] === '.' || p[j - 1] === s[i - 1]) {
            dp[i]![j] = dp[i - 1]![j - 1]!;
          } else if (p[j - 1] === '*') {
            dp[i]![j] = dp[i]![j - 2]!;
            if (p[j - 2] === '.' || p[j - 2] === s[i - 1]) {
              dp[i]![j] = dp[i]![j]! | dp[i - 1]![j]!;
            }
          }
        }
      }
      return dp[m]![n] ? 'true' : 'false';
    },
  },
  {
    slug: 'distinct-subsequences',
    title: 'Distinct Subsequences',
    difficulty: 'HARD',
    tags: ['strings', 'dynamic-programming'],
    description:
      'Count the number of distinct subsequences of `s` that equal `t`.\n\n**Input Format**\n- Line 1: string `s`\n- Line 2: string `t`\n\n**Output Format**\nPrint the count.',
    constraints: '1 <= |t| <= |s| <= 500\nAnswer fits in 64-bit integer.',
    editorial:
      'Iterate backward over `j` in 1D DP: whenever `s[i] == t[j-1]`, add `dp[j-1]` into `dp[j]`. **Time:** O(|s|*|t|), **Space:** O(|t|).',
    testCases: [
      { input: 'rabbbit\nrabbit', expected: '3', isHidden: false },
      { input: 'babgbag\nbag', expected: '5', isHidden: false },
      { input: 'abc\ndef', expected: '0', isHidden: true },
      { input: 'aaaa\naa', expected: '6', isHidden: true },
      { input: 'a\na', expected: '1', isHidden: true },
      { input: 'ababab\nab', expected: '6', isHidden: true },
    ],
    solve: (raw) => {
      const [s = '', t = ''] = tokens(raw);
      const dp = new Array<bigint>(t.length + 1).fill(0n);
      dp[0] = 1n;
      for (let i = 0; i < s.length; i += 1) {
        for (let j = t.length; j >= 1; j -= 1) {
          if (s[i] === t[j - 1]) dp[j] = dp[j]! + dp[j - 1]!;
        }
      }
      return dp[t.length]!.toString();
    },
  },
  {
    slug: 'longest-valid-parentheses',
    title: 'Longest Valid Parentheses',
    difficulty: 'HARD',
    tags: ['strings', 'stack-and-queue', 'dynamic-programming'],
    description:
      'Given a string containing only `(` and `)`, find the length of the longest well-formed contiguous parentheses substring.\n\n**Input Format**\n- Line 1: string `s`\n\n**Output Format**\nPrint the maximum valid substring length.',
    constraints: '1 <= s.length <= 10^5',
    editorial:
      'Keep a stack initialized with sentinel `-1`. Push index on `(`, pop on `)`: if stack becomes empty push `i` as the new base, else update `best = max(best, i - stack.top)`. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '(()', expected: '2', isHidden: false },
      { input: ')()())', expected: '4', isHidden: false },
      { input: '(((', expected: '0', isHidden: true },
      { input: '()(())', expected: '6', isHidden: true },
      { input: '()(()', expected: '2', isHidden: true },
      { input: ')()()(', expected: '4', isHidden: true },
    ],
    solve: (raw) => {
      const s = raw.trim();
      const st = [-1];
      let best = 0;
      for (let i = 0; i < s.length; i += 1) {
        if (s[i] === '(') st.push(i);
        else {
          st.pop();
          if (!st.length) st.push(i);
          else best = Math.max(best, i - st[st.length - 1]!);
        }
      }
      return String(best);
    },
  },
  {
    slug: 'course-schedule-ii',
    title: 'Course Schedule II (Lexicographic Order)',
    difficulty: 'HARD',
    tags: ['graphs', 'sorting'],
    description:
      'Given `n` courses (`0..n-1`) and `m` prerequisites `a b` (`b` must precede `a`), print the **lexicographically smallest** valid course ordering, or `IMPOSSIBLE` if a cycle exists.\n\n**Input Format**\n- Line 1: integers `n m`\n- Next `m` lines: `a b`\n\n**Output Format**\nSpace-separated course order or `IMPOSSIBLE`.',
    constraints: '1 <= n <= 5000\n0 <= m <= 50000',
    editorial:
      'Run Kahn’s topological sort popping the smallest available zero-indegree course each step (min-heap). **Time:** O((n + m) log n), **Space:** O(n + m).',
    testCases: [
      { input: '4 4\n1 0\n2 0\n3 1\n3 2', expected: '0 1 2 3', isHidden: false },
      { input: '2 2\n1 0\n0 1', expected: 'IMPOSSIBLE', isHidden: false },
      { input: '3 0', expected: '0 1 2', isHidden: true },
      { input: '4 2\n0 2\n1 3', expected: '2 0 3 1', isHidden: true },
      { input: '3 3\n0 1\n1 2\n2 0', expected: 'IMPOSSIBLE', isHidden: true },
      { input: '5 3\n0 4\n1 4\n2 0', expected: '3 4 0 1 2', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const m = t[1]!;
      const adj: number[][] = Array.from({ length: n }, () => []);
      const indeg = new Int32Array(n);
      for (let i = 0; i < m; i += 1) {
        const a = t[2 + 2 * i]!;
        const b = t[3 + 2 * i]!;
        adj[b]!.push(a);
        indeg[a]! += 1;
      }
      const avail: number[] = [];
      for (let i = 0; i < n; i += 1) if (indeg[i] === 0) avail.push(i);
      const out: number[] = [];
      while (avail.length) {
        avail.sort((x, y) => x - y);
        const u = avail.shift()!;
        out.push(u);
        for (const v of adj[u]!) {
          indeg[v]! -= 1;
          if (indeg[v] === 0) avail.push(v);
        }
      }
      return out.length === n ? out.join(' ') : 'IMPOSSIBLE';
    },
  },
  {
    slug: 'network-delay-time',
    title: 'Network Delay Time',
    difficulty: 'HARD',
    tags: ['graphs', 'greedy'],
    description:
      'A directed weighted graph has `n` nodes (`1..n`) and `m` edges `(u, v, w)`. A signal leaves node `k`. Print the minimum time for all nodes to receive the signal, or `-1` if some node is unreachable.\n\n**Input Format**\n- Line 1: integers `n m k`\n- Next `m` lines: `u v w`\n\n**Output Format**\nPrint the maximum shortest-path distance from `k`, or `-1`.',
    constraints: '1 <= n <= 500\n0 <= w <= 10^4',
    editorial:
      'Run Dijkstra’s shortest path from `k`. Return the maximum finite distance across all nodes, or `-1` if any remains `INF`. **Time:** O((n + m) log n), **Space:** O(n + m).',
    testCases: [
      { input: '4 3 2\n2 1 1\n2 3 1\n3 4 1', expected: '2', isHidden: false },
      { input: '2 1 2\n1 2 1', expected: '-1', isHidden: false },
      { input: '1 0 1', expected: '0', isHidden: true },
      { input: '3 3 1\n1 2 10\n1 3 2\n3 2 3', expected: '5', isHidden: true },
      { input: '4 5 1\n1 2 4\n1 3 1\n3 2 2\n2 4 1\n3 4 5', expected: '4', isHidden: true },
      { input: '3 1 1\n1 2 5', expected: '-1', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const m = t[1]!;
      const k = t[2]!;
      const adj: [number, number][][] = Array.from({ length: n + 1 }, () => []);
      for (let i = 0; i < m; i += 1) {
        adj[t[3 + 3 * i]!]!.push([t[4 + 3 * i]!, t[5 + 3 * i]!]);
      }
      const dist = new Array<number>(n + 1).fill(Infinity);
      const vis = new Uint8Array(n + 1);
      dist[k] = 0;
      for (let it = 0; it < n; it += 1) {
        let u = -1;
        for (let i = 1; i <= n; i += 1) {
          if (!vis[i] && (u === -1 || dist[i]! < dist[u]!)) u = i;
        }
        if (u === -1 || dist[u] === Infinity) break;
        vis[u] = 1;
        for (const [v, w] of adj[u]!) {
          if (dist[u]! + w < dist[v]!) dist[v] = dist[u]! + w;
        }
      }
      let mx = 0;
      for (let i = 1; i <= n; i += 1) {
        if (dist[i] === Infinity) return '-1';
        mx = Math.max(mx, dist[i]!);
      }
      return String(mx);
    },
  },
  {
    slug: 'cheapest-flights-within-k-stops',
    title: 'Cheapest Flights Within K Stops',
    difficulty: 'HARD',
    tags: ['graphs', 'dynamic-programming'],
    description:
      'Given `n` cities (`0..n-1`) and `m` directed flights `(u, v, price)`, find the cheapest price from `src` to `dst` using at most `k` intermediate stops (`k + 1` edges), or `-1` if impossible.\n\n**Input Format**\n- Line 1: integers `n m src dst k`\n- Next `m` lines: `u v price`\n\n**Output Format**\nPrint minimum price or `-1`.',
    constraints: '1 <= n <= 100\n0 <= k < n',
    editorial:
      'Run `k + 1` relaxation rounds of Bellman–Ford cloning the distance array each round so a path cannot use more than `k + 1` flights. **Time:** O(k * m), **Space:** O(n).',
    testCases: [
      { input: '4 5 0 3 1\n0 1 100\n1 2 100\n2 0 100\n1 3 600\n2 3 200', expected: '700', isHidden: false },
      { input: '3 3 0 2 0\n0 1 100\n1 2 100\n0 2 500', expected: '500', isHidden: false },
      { input: '3 3 0 2 1\n0 1 100\n1 2 100\n0 2 500', expected: '200', isHidden: true },
      { input: '3 1 0 2 2\n0 1 100', expected: '-1', isHidden: true },
      { input: '2 0 0 0 0', expected: '0', isHidden: true },
      { input: '4 4 0 3 1\n0 1 50\n1 2 50\n2 3 50\n0 3 400', expected: '400', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const m = t[1]!;
      const src = t[2]!;
      const dst = t[3]!;
      const k = t[4]!;
      const edges: [number, number, number][] = [];
      for (let i = 0; i < m; i += 1) edges.push([t[5 + 3 * i]!, t[6 + 3 * i]!, t[7 + 3 * i]!]);
      let dist = new Array<number>(n).fill(Infinity);
      dist[src] = 0;
      for (let r = 0; r <= k; r += 1) {
        const next = [...dist];
        for (const [u, v, p] of edges) {
          if (dist[u]! + p < next[v]!) next[v] = dist[u]! + p;
        }
        dist = next;
      }
      return dist[dst] === Infinity ? '-1' : String(dist[dst]);
    },
  },
  {
    slug: 'minimum-spanning-tree-cost',
    title: 'Minimum Spanning Tree Cost',
    difficulty: 'HARD',
    tags: ['graphs', 'greedy', 'sorting'],
    description:
      'Given a connected undirected weighted graph with `n` vertices (`0..n-1`) and `m` edges, compute the total weight of its Minimum Spanning Tree (or `-1` if disconnected).\n\n**Input Format**\n- Line 1: integers `n m`\n- Next `m` lines: `u v w`\n\n**Output Format**\nPrint the MST total weight or `-1`.',
    constraints: '1 <= n <= 10^5\n0 <= m <= 2 * 10^5',
    editorial:
      'Kruskal’s algorithm: sort edges by weight ascending and greedily union endpoints in different components using Disjoint Set Union. **Time:** O(m log m), **Space:** O(n).',
    testCases: [
      { input: '4 5\n0 1 10\n0 2 6\n0 3 5\n1 3 15\n2 3 4', expected: '19', isHidden: false },
      { input: '3 1\n0 1 5', expected: '-1', isHidden: false },
      { input: '1 0', expected: '0', isHidden: true },
      { input: '3 3\n0 1 1\n1 2 2\n0 2 3', expected: '3', isHidden: true },
      { input: '5 7\n0 1 2\n0 3 6\n1 2 3\n1 3 8\n1 4 5\n2 4 7\n3 4 9', expected: '16', isHidden: true },
      { input: '4 3\n0 1 4\n1 2 4\n2 3 4', expected: '12', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const m = t[1]!;
      const edges: [number, number, number][] = [];
      for (let i = 0; i < m; i += 1) edges.push([t[2 + 3 * i]!, t[3 + 3 * i]!, t[4 + 3 * i]!]);
      edges.sort((a, b) => a[2] - b[2]);
      const p = Array.from({ length: n }, (_, i) => i);
      const find = (x: number): number => {
        while (p[x] !== x) {
          p[x] = p[p[x]!]!;
          x = p[x]!;
        }
        return x;
      };
      let total = 0;
      let used = 0;
      for (const [u, v, w] of edges) {
        const ru = find(u);
        const rv = find(v);
        if (ru !== rv) {
          p[ru] = rv;
          total += w;
          used += 1;
        }
      }
      return used === n - 1 ? String(total) : '-1';
    },
  },
  {
    slug: 'longest-increasing-path-in-matrix',
    title: 'Longest Increasing Path in a Matrix',
    difficulty: 'HARD',
    tags: ['graphs', 'dynamic-programming', 'searching'],
    description:
      'Given an `m × n` integer matrix, find the length of the longest strictly increasing 4-directional path.\n\n**Input Format**\n- Line 1: integers `m n`\n- Next `m` lines: `n` integers\n\n**Output Format**\nPrint the longest path length.',
    constraints: '1 <= m, n <= 200',
    editorial:
      'DFS with memoization on every cell `(r, c)`. Strict inequality ensures the dependency graph is a DAG so cycles never occur. **Time:** O(m * n), **Space:** O(m * n).',
    testCases: [
      { input: '3 3\n9 9 4\n6 6 8\n2 1 1', expected: '4', isHidden: false },
      { input: '3 3\n3 4 5\n3 2 6\n2 2 1', expected: '4', isHidden: false },
      { input: '1 1\n5', expected: '1', isHidden: true },
      { input: '2 2\n7 7\n7 7', expected: '1', isHidden: true },
      { input: '1 5\n1 2 3 4 5', expected: '5', isHidden: true },
      { input: '3 3\n1 2 3\n6 5 4\n7 8 9', expected: '9', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const m = t[0]!;
      const n = t[1]!;
      const g: number[][] = [];
      let idx = 2;
      for (let r = 0; r < m; r += 1) {
        g.push(t.slice(idx, idx + n));
        idx += n;
      }
      const memo = Array.from({ length: m }, () => new Int32Array(n));
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const;
      const dfs = (r: number, c: number): number => {
        if (memo[r]![c]) return memo[r]![c]!;
        let best = 1;
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < m && nc >= 0 && nc < n && g[nr]![nc]! > g[r]![c]!) {
            best = Math.max(best, 1 + dfs(nr, nc));
          }
        }
        memo[r]![c] = best;
        return best;
      };
      let ans = 1;
      for (let r = 0; r < m; r += 1) {
        for (let c = 0; c < n; c += 1) ans = Math.max(ans, dfs(r, c));
      }
      return String(ans);
    },
  },
  {
    slug: 'median-of-two-sorted-arrays',
    title: 'Median of Two Sorted Arrays',
    difficulty: 'HARD',
    tags: ['binary-search', 'arrays'],
    description:
      'Given two sorted integer arrays of lengths `n` and `m`, compute the median of the merged sorted array formatted to **one decimal place** (e.g., `2.0`, `2.5`).\n\n**Input Format**\n- Line 1: integers `n m`\n- Line 2: `n` sorted integers (skip line if `n = 0`)\n- Line 3: `m` sorted integers\n\n**Output Format**\nPrint the median with exactly 1 decimal place.',
    constraints: '0 <= n, m <= 10^5\nn + m >= 1',
    editorial:
      'Binary search the partition `i` inside the smaller array so `leftMax <= rightMin` across both arrays. **Time:** O(log min(n, m)), **Space:** O(1).',
    testCases: [
      { input: '2 1\n1 3\n2', expected: '2.0', isHidden: false },
      { input: '2 2\n1 2\n3 4', expected: '2.5', isHidden: false },
      { input: '0 1\n5', expected: '5.0', isHidden: true },
      { input: '2 0\n1 3', expected: '2.0', isHidden: true },
      { input: '3 3\n-5 -3 -1\n2 4 6', expected: '0.5', isHidden: true },
      { input: '2 2\n0 0\n0 0', expected: '0.0', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const m = t[1]!;
      const merged = t.slice(2, 2 + n + m).sort((a, b) => a - b);
      const tot = merged.length;
      const med =
        tot % 2 === 1 ? merged[tot >> 1]! : (merged[(tot >> 1) - 1]! + merged[tot >> 1]!) / 2;
      return med.toFixed(1);
    },
  },
  {
    slug: 'split-array-largest-sum',
    title: 'Split Array Largest Sum',
    difficulty: 'HARD',
    tags: ['binary-search', 'greedy', 'dynamic-programming'],
    description:
      'Split an array of non-negative integers into `k` non-empty contiguous subarrays so that the **largest** subarray sum is minimized.\n\n**Input Format**\n- Line 1: integers `n k`\n- Line 2: `n` non-negative integers\n\n**Output Format**\nPrint the minimized largest subarray sum.',
    constraints: '1 <= k <= n <= 10^5',
    editorial:
      'Binary search the answer `cap` on `[max(nums), sum(nums)]` and greedily count chunks needed when each chunk cannot exceed `cap`. **Time:** O(n log sum), **Space:** O(1).',
    testCases: [
      { input: '5 2\n7 2 5 10 8', expected: '18', isHidden: false },
      { input: '5 2\n1 2 3 4 5', expected: '9', isHidden: false },
      { input: '3 3\n1 4 4', expected: '4', isHidden: true },
      { input: '4 1\n10 20 30 40', expected: '100', isHidden: true },
      { input: '4 2\n0 0 0 0', expected: '0', isHidden: true },
      { input: '6 3\n2 3 1 2 4 3', expected: '6', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const k = t[1]!;
      const arr = t.slice(2, 2 + n);
      let lo = Math.max(...arr);
      let hi = arr.reduce((a, b) => a + b, 0);
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        let parts = 1;
        let cur = 0;
        for (const x of arr) {
          if (cur + x > mid) {
            parts += 1;
            cur = 0;
          }
          cur += x;
        }
        if (parts <= k) hi = mid;
        else lo = mid + 1;
      }
      return String(lo);
    },
  },
  {
    slug: 'binary-tree-maximum-path-sum',
    title: 'Binary Tree Maximum Path Sum',
    difficulty: 'HARD',
    tags: ['trees', 'dynamic-programming'],
    description:
      'Given a binary tree in level-order (`-1` denotes a null child; present node values are never `-1`), find the maximum sum of any non-empty path between any two nodes.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers (`-1` means null)\n\n**Output Format**\nPrint the maximum path sum.',
    constraints: '1 <= n <= 10^4',
    editorial:
      'At each node compute `gainL = max(0, dfs(left))` and `gainR = max(0, dfs(right))`, update global answer with `node.val + gainL + gainR`, and return `node.val + max(gainL, gainR)`. **Time:** O(n), **Space:** O(h).',
    testCases: [
      { input: '3\n1 2 3', expected: '6', isHidden: false },
      { input: '7\n-10 9 20 -1 -1 15 7', expected: '42', isHidden: false },
      { input: '1\n5', expected: '5', isHidden: true },
      { input: '1\n-5', expected: '-5', isHidden: true },
      { input: '7\n2 -2 3 4 -1 5 6', expected: '14', isHidden: true },
      { input: '3\n-3 -2 -5', expected: '-2', isHidden: true },
    ],
    solve: (raw) => {
      const root = buildLevelTree(readArray(raw).arr);
      let best = -Infinity;
      const dfs = (node: TreeNode | null): number => {
        if (!node) return 0;
        const l = Math.max(0, dfs(node.l));
        const r = Math.max(0, dfs(node.r));
        best = Math.max(best, node.v + l + r);
        return node.v + Math.max(l, r);
      };
      dfs(root);
      return String(best);
    },
  },
  {
    slug: 'word-ladder',
    title: 'Word Ladder',
    difficulty: 'HARD',
    tags: ['graphs', 'searching', 'strings'],
    description:
      'Transform `begin` word to `end` word changing exactly one letter per step, where every intermediate word must belong to the dictionary. Print the number of words in the shortest sequence, or `0` if impossible.\n\n**Input Format**\n- Line 1: `begin end`\n- Line 2: integer `n`\n- Line 3: `n` dictionary words\n\n**Output Format**\nPrint shortest ladder length (counting `begin` and `end`), or `0`.',
    constraints: '1 <= n <= 5000\nAll words have equal length `<= 10`.',
    editorial:
      'Run BFS from `begin` generating all 26 single-letter mutations present in the remaining word set (removing visited words immediately). **Time:** O(n * L * 26), **Space:** O(n * L).',
    testCases: [
      { input: 'hit cog\n6\nhot dot dog lot log cog', expected: '5', isHidden: false },
      { input: 'hit cog\n5\nhot dot dog lot log', expected: '0', isHidden: false },
      { input: 'a c\n3\na b c', expected: '2', isHidden: true },
      { input: 'cat dog\n4\ncot cog dot dog', expected: '4', isHidden: true },
      { input: 'aaa bbb\n2\naab abb', expected: '0', isHidden: true },
      { input: 'cold warm\n6\ncord card ward warm wold woad', expected: '5', isHidden: true },
    ],
    solve: (raw) => {
      const ls = lines(raw);
      const [begin = '', end = ''] = tokens(ls[0]!);
      const n = Number(ls[1]!.trim());
      const dict = new Set(tokens(ls[2] ?? '').slice(0, n));
      if (!dict.has(end)) return '0';
      const q: [string, number][] = [[begin, 1]];
      dict.delete(begin);
      for (let h = 0; h < q.length; h += 1) {
        const [word, steps] = q[h]!;
        if (word === end) return String(steps);
        for (let i = 0; i < word.length; i += 1) {
          for (let c = 97; c <= 122; c += 1) {
            const ch = String.fromCharCode(c);
            if (ch === word[i]) continue;
            const nxt = word.slice(0, i) + ch + word.slice(i + 1);
            if (dict.has(nxt)) {
              dict.delete(nxt);
              q.push([nxt, steps + 1]);
            }
          }
        }
      }
      return '0';
    },
  },
  {
    slug: 'n-queens-count',
    title: 'N-Queens II (Count Solutions)',
    difficulty: 'HARD',
    tags: ['searching'],
    description:
      'Count the total number of distinct ways to place `n` queens on an `n × n` chessboard so no two queens attack each other.\n\n**Input Format**\n- Line 1: integer `n`\n\n**Output Format**\nPrint the number of valid placements.',
    constraints: '1 <= n <= 12',
    editorial:
      'Backtrack row-by-row tracking occupied columns, main diagonals (`r - c`), and anti-diagonals (`r + c`) using bitmasks/sets. **Time:** O(n!), **Space:** O(n).',
    testCases: [
      { input: '4', expected: '2', isHidden: false },
      { input: '1', expected: '1', isHidden: false },
      { input: '2', expected: '0', isHidden: true },
      { input: '3', expected: '0', isHidden: true },
      { input: '8', expected: '92', isHidden: true },
      { input: '9', expected: '352', isHidden: true },
    ],
    solve: (raw) => {
      const n = Number(raw.trim());
      const cols = new Set<number>();
      const d1 = new Set<number>();
      const d2 = new Set<number>();
      let count = 0;
      const dfs = (r: number) => {
        if (r === n) {
          count += 1;
          return;
        }
        for (let c = 0; c < n; c += 1) {
          if (cols.has(c) || d1.has(r - c) || d2.has(r + c)) continue;
          cols.add(c);
          d1.add(r - c);
          d2.add(r + c);
          dfs(r + 1);
          cols.delete(c);
          d1.delete(r - c);
          d2.delete(r + c);
        }
      };
      dfs(0);
      return String(count);
    },
  },
];
