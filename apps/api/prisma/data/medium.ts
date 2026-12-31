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

export const MEDIUM_PROBLEMS: ProblemSeedDef[] = [
  {
    slug: 'binary-search',
    title: 'Binary Search',
    difficulty: 'MEDIUM',
    tags: ['arrays', 'binary-search', 'searching'],
    description:
      'Given a sorted array of distinct integers `nums` and a `target` value, return the 0-based index of `target`, or `-1` if it is not present.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` ascending distinct integers\n- Line 3: integer `target`\n\n**Output Format**\nPrint the 0-based index or `-1`.',
    constraints: '1 <= n <= 10^5\n-10^9 <= nums[i], target <= 10^9',
    editorial:
      'Halve the search interval `[lo, hi]` by comparing `nums[mid]` with `target`. **Time:** O(log n), **Space:** O(1).',
    testCases: [
      { input: '6\n-1 0 3 5 9 12\n9', expected: '4', isHidden: false },
      { input: '6\n-1 0 3 5 9 12\n2', expected: '-1', isHidden: false },
      { input: '1\n5\n5', expected: '0', isHidden: true },
      { input: '1\n5\n6', expected: '-1', isHidden: true },
      { input: '5\n1 3 5 7 9\n1', expected: '0', isHidden: true },
      { input: '5\n1 3 5 7 9\n9', expected: '4', isHidden: true },
    ],
    solve: (raw) => {
      const { arr, rest } = readArray(raw);
      const target = rest[0]!;
      let lo = 0;
      let hi = arr.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid] === target) return String(mid);
        if (arr[mid]! < target) lo = mid + 1;
        else hi = mid - 1;
      }
      return '-1';
    },
  },
  {
    slug: 'maximum-subarray',
    title: 'Maximum Subarray',
    difficulty: 'MEDIUM',
    tags: ['arrays', 'dynamic-programming'],
    description:
      'Find the contiguous non-empty subarray with the largest sum and print that sum.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint a single integer: maximum subarray sum.',
    constraints: '1 <= n <= 10^5\n-10^4 <= nums[i] <= 10^4',
    editorial:
      'Use Kadane’s algorithm: keep `curr = max(x, curr + x)` and `best = max(best, curr)`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '9\n-2 1 -3 4 -1 2 1 -5 4', expected: '6', isHidden: false },
      { input: '5\n5 4 -1 7 8', expected: '23', isHidden: false },
      { input: '1\n-7', expected: '-7', isHidden: true },
      { input: '4\n-5 -2 -9 -1', expected: '-1', isHidden: true },
      { input: '3\n0 0 0', expected: '0', isHidden: true },
      { input: '6\n1 -1 1 -1 10 -2', expected: '10', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let curr = arr[0]!;
      let best = arr[0]!;
      for (let i = 1; i < arr.length; i += 1) {
        curr = Math.max(arr[i]!, curr + arr[i]!);
        best = Math.max(best, curr);
      }
      return String(best);
    },
  },
  {
    slug: 'product-of-array-except-self',
    title: 'Product of Array Except Self',
    difficulty: 'MEDIUM',
    tags: ['arrays'],
    description:
      'Compute an array `ans` where `ans[i]` equals the product of all elements except `nums[i]`, without using division.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint `n` space-separated integers.',
    constraints: '2 <= n <= 10^5\nAll products fit in 64-bit signed integer.',
    editorial:
      'Fill `ans[i]` with the prefix product before `i`, then multiply by a running suffix product in a reverse pass. **Time:** O(n), **Space:** O(1) extra.',
    testCases: [
      { input: '4\n1 2 3 4', expected: '24 12 8 6', isHidden: false },
      { input: '5\n-1 1 0 -3 3', expected: '0 0 9 0 0', isHidden: false },
      { input: '3\n0 0 2', expected: '0 0 0', isHidden: true },
      { input: '2\n5 7', expected: '7 5', isHidden: true },
      { input: '4\n-1 -2 -3 -4', expected: '-24 -12 -8 -6', isHidden: true },
      { input: '3\n2 2 2', expected: '4 4 4', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      const out = new Array<number>(arr.length).fill(1);
      let pre = 1;
      for (let i = 0; i < arr.length; i += 1) {
        out[i] = pre;
        pre *= arr[i]!;
      }
      let suf = 1;
      for (let i = arr.length - 1; i >= 0; i -= 1) {
        out[i] = out[i]! * suf;
        suf *= arr[i]!;
      }
      return out.map((v) => (v === 0 ? 0 : v)).join(' ');
    },
  },
  {
    slug: 'merge-intervals',
    title: 'Merge Intervals',
    difficulty: 'MEDIUM',
    tags: ['arrays', 'sorting'],
    description:
      'Given `n` closed intervals `[start, end]`, merge all overlapping intervals and print the resulting disjoint intervals sorted by start.\n\n**Input Format**\n- Line 1: integer `n`\n- Next `n` lines: `start end`\n\n**Output Format**\nPrint each merged interval on its own line as `start end`.',
    constraints: '1 <= n <= 10^5\n0 <= start <= end <= 10^9',
    editorial:
      'Sort by start coordinate. Extend the last merged interval’s end when `curr.start <= last.end`; otherwise push a new interval. **Time:** O(n log n), **Space:** O(n).',
    testCases: [
      { input: '4\n1 3\n2 6\n8 10\n15 18', expected: '1 6\n8 10\n15 18', isHidden: false },
      { input: '2\n1 4\n4 5', expected: '1 5', isHidden: false },
      { input: '1\n5 9', expected: '5 9', isHidden: true },
      { input: '3\n1 10\n2 3\n4 8', expected: '1 10', isHidden: true },
      { input: '4\n5 6\n1 2\n3 4\n2 3', expected: '1 4\n5 6', isHidden: true },
      { input: '3\n0 0\n0 2\n3 3', expected: '0 2\n3 3', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const ivs: [number, number][] = [];
      for (let i = 0; i < n; i += 1) ivs.push([t[1 + 2 * i]!, t[2 + 2 * i]!]);
      ivs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const out: [number, number][] = [ivs[0]!];
      for (let i = 1; i < ivs.length; i += 1) {
        const last = out[out.length - 1]!;
        if (ivs[i]![0] <= last[1]) last[1] = Math.max(last[1], ivs[i]![1]);
        else out.push(ivs[i]!);
      }
      return out.map(([a, b]) => `${a} ${b}`).join('\n');
    },
  },
  {
    slug: 'insert-interval',
    title: 'Insert Interval',
    difficulty: 'MEDIUM',
    tags: ['arrays', 'sorting'],
    description:
      'Given `n` sorted non-overlapping intervals and a new interval `[ns, ne]`, insert and merge it cleanly.\n\n**Input Format**\n- Line 1: integer `n`\n- Next `n` lines: `start end`\n- Last line: `ns ne`\n\n**Output Format**\nPrint each merged interval on its own line as `start end`.',
    constraints: '0 <= n <= 10^5',
    editorial:
      'Push intervals strictly before `[ns, ne]`, merge all overlapping intervals into `[ns, ne]`, push the merged interval, then flush intervals strictly after. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '2\n1 3\n6 9\n2 5', expected: '1 5\n6 9', isHidden: false },
      { input: '5\n1 2\n3 5\n6 7\n8 10\n12 16\n4 8', expected: '1 2\n3 10\n12 16', isHidden: false },
      { input: '0\n5 7', expected: '5 7', isHidden: true },
      { input: '2\n3 5\n8 10\n1 2', expected: '1 2\n3 5\n8 10', isHidden: true },
      { input: '2\n1 2\n3 4\n6 9', expected: '1 2\n3 4\n6 9', isHidden: true },
      { input: '2\n2 4\n6 8\n1 10', expected: '1 10', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const ivs: [number, number][] = [];
      for (let i = 0; i < n; i += 1) ivs.push([t[1 + 2 * i]!, t[2 + 2 * i]!]);
      let ns = t[1 + 2 * n]!;
      let ne = t[2 + 2 * n]!;
      const res: [number, number][] = [];
      let i = 0;
      while (i < n && ivs[i]![1] < ns) res.push(ivs[i++]!);
      while (i < n && ivs[i]![0] <= ne) {
        ns = Math.min(ns, ivs[i]![0]);
        ne = Math.max(ne, ivs[i]![1]);
        i += 1;
      }
      res.push([ns, ne]);
      while (i < n) res.push(ivs[i++]!);
      return res.map(([a, b]) => `${a} ${b}`).join('\n');
    },
  },
  {
    slug: 'non-overlapping-intervals',
    title: 'Non-overlapping Intervals',
    difficulty: 'MEDIUM',
    tags: ['greedy', 'sorting'],
    description:
      'Find the minimum number of intervals you must remove so the remaining intervals are non-overlapping (touching endpoints `[1,2]` and `[2,3]` do not overlap).\n\n**Input Format**\n- Line 1: integer `n`\n- Next `n` lines: `start end`\n\n**Output Format**\nPrint minimum removals.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Activity Selection greedy: sort by end coordinate ascending. Keep an interval whenever `start >= lastEnd`, otherwise increment removals. **Time:** O(n log n), **Space:** O(1) extra.',
    testCases: [
      { input: '4\n1 2\n2 3\n3 4\n1 3', expected: '1', isHidden: false },
      { input: '3\n1 2\n1 2\n1 2', expected: '2', isHidden: false },
      { input: '2\n1 2\n2 3', expected: '0', isHidden: true },
      { input: '1\n5 10', expected: '0', isHidden: true },
      { input: '4\n1 10\n2 3\n3 4\n4 5', expected: '1', isHidden: true },
      { input: '5\n0 2\n1 3\n2 4\n3 5\n4 6', expected: '2', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const ivs: [number, number][] = [];
      for (let i = 0; i < n; i += 1) ivs.push([t[1 + 2 * i]!, t[2 + 2 * i]!]);
      ivs.sort((a, b) => a[1] - b[1]);
      let end = -Infinity;
      let kept = 0;
      for (const [s, e] of ivs) {
        if (s >= end) {
          kept += 1;
          end = e;
        }
      }
      return String(n - kept);
    },
  },
  {
    slug: 'top-k-frequent-elements',
    title: 'Top K Frequent Elements',
    difficulty: 'MEDIUM',
    tags: ['hashing', 'sorting'],
    description:
      'Return the `k` most frequent integers in ascending numerical order (ties broken by smaller value).\n\n**Input Format**\n- Line 1: integers `n k`\n- Line 2: `n` integers\n\n**Output Format**\nPrint the `k` integers sorted ascending.',
    constraints: '1 <= k <= unique elements <= n <= 10^5',
    editorial:
      'Count frequencies in a hash map, sort `(freq desc, val asc)` or use bucket sort in O(n), take the first `k` values, and sort ascending for canonical output. **Time:** O(n log n) / O(n) bucket, **Space:** O(n).',
    testCases: [
      { input: '6 2\n1 1 1 2 2 3', expected: '1 2', isHidden: false },
      { input: '1 1\n5', expected: '5', isHidden: false },
      { input: '7 2\n4 4 1 1 1 2 2', expected: '1 2', isHidden: true },
      { input: '5 3\n9 8 7 8 9', expected: '7 8 9', isHidden: true },
      { input: '6 1\n-1 -1 2 2 2 3', expected: '2', isHidden: true },
      { input: '8 2\n5 5 3 3 3 2 2 2', expected: '2 3', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const k = t[1]!;
      const freq = new Map<number, number>();
      for (const x of t.slice(2, 2 + n)) freq.set(x, (freq.get(x) ?? 0) + 1);
      return [...freq.entries()]
        .sort((a, b) => b[1] - a[1] || a[0] - b[0])
        .slice(0, k)
        .map(([v]) => v)
        .sort((a, b) => a - b)
        .join(' ');
    },
  },
  {
    slug: 'group-anagrams',
    title: 'Group Anagrams',
    difficulty: 'MEDIUM',
    tags: ['strings', 'hashing', 'sorting'],
    description:
      'Given `n` lowercase words, group words that are anagrams of each other. Sort words inside each group lexicographically, and sort groups by their first word.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` space-separated words\n\n**Output Format**\nPrint each group on its own line.',
    constraints: '1 <= n <= 10^4\n1 <= word.length <= 100',
    editorial:
      'Map each word by its sorted character signature (or 26-count key) to a bucket list, then sort each group and sort groups lexicographically. **Time:** O(n * L log L), **Space:** O(n * L).',
    testCases: [
      { input: '6\neat tea tan ate nat bat', expected: 'ate eat tea\nbat\nnat tan', isHidden: false },
      { input: '1\nhello', expected: 'hello', isHidden: false },
      { input: '4\nab ba cd dc', expected: 'ab ba\ncd dc', isHidden: true },
      { input: '3\na b c', expected: 'a\nb\nc', isHidden: true },
      { input: '3\nabc bca cab', expected: 'abc bca cab', isHidden: true },
      { input: '4\ndog god act cat', expected: 'act cat\ndog god', isHidden: true },
    ],
    solve: (raw) => {
      const t = tokens(raw);
      const n = Number(t[0]);
      const words = t.slice(1, 1 + n);
      const map = new Map<string, string[]>();
      for (const w of words) {
        const key = [...w].sort().join('');
        const list = map.get(key) ?? [];
        list.push(w);
        map.set(key, list);
      }
      return [...map.values()]
        .map((g) => g.sort())
        .sort((a, b) => a[0]!.localeCompare(b[0]!))
        .map((g) => g.join(' '))
        .join('\n');
    },
  },
  {
    slug: 'longest-consecutive-sequence',
    title: 'Longest Consecutive Sequence',
    difficulty: 'MEDIUM',
    tags: ['arrays', 'hashing'],
    description:
      'Given an unsorted array of integers, find the length of the longest sequence of consecutive integers (e.g., `1, 2, 3, 4`).\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint the maximum sequence length.',
    constraints: '0 <= n <= 10^5\n-10^9 <= nums[i] <= 10^9',
    editorial:
      'Insert all numbers into a hash set. Only start counting upward from `x` when `x - 1` is absent so each element is visited at most twice. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '6\n100 4 200 1 3 2', expected: '4', isHidden: false },
      { input: '10\n0 3 7 2 5 8 4 6 0 1', expected: '9', isHidden: false },
      { input: '1\n42', expected: '1', isHidden: true },
      { input: '4\n1 1 1 1', expected: '1', isHidden: true },
      { input: '5\n-3 -2 -1 0 10', expected: '4', isHidden: true },
      { input: '4\n10 30 50 70', expected: '1', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      const set = new Set(arr);
      let best = 0;
      for (const x of set) {
        if (!set.has(x - 1)) {
          let len = 1;
          while (set.has(x + len)) len += 1;
          if (len > best) best = len;
        }
      }
      return String(best);
    },
  },
  {
    slug: 'subarray-sum-equals-k',
    title: 'Subarray Sum Equals K',
    difficulty: 'MEDIUM',
    tags: ['arrays', 'hashing'],
    description:
      'Count the total number of contiguous non-empty subarrays whose sum equals `k` (array may contain negative numbers and zeroes).\n\n**Input Format**\n- Line 1: integers `n k`\n- Line 2: `n` integers\n\n**Output Format**\nPrint the count.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Keep a running prefix sum `p` and frequency map `count[prefix]`. At each step add `count[p - k]` to the answer, then increment `count[p]`. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '3 2\n1 1 1', expected: '2', isHidden: false },
      { input: '3 3\n1 2 3', expected: '2', isHidden: false },
      { input: '4 0\n0 0 0 0', expected: '10', isHidden: true },
      { input: '5 0\n1 -1 1 -1 1', expected: '6', isHidden: true },
      { input: '1 -5\n-5', expected: '1', isHidden: true },
      { input: '4 10\n1 2 3 4', expected: '1', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const k = t[1]!;
      const freq = new Map<number, number>([[0, 1]]);
      let sum = 0;
      let ans = 0;
      for (const x of t.slice(2, 2 + n)) {
        sum += x;
        ans += freq.get(sum - k) ?? 0;
        freq.set(sum, (freq.get(sum) ?? 0) + 1);
      }
      return String(ans);
    },
  },
  {
    slug: 'three-sum',
    title: '3Sum',
    difficulty: 'MEDIUM',
    tags: ['arrays', 'sorting'],
    description:
      'Find all **unique** triplets `(a, b, c)` from the array (`a <= b <= c`) such that `a + b + c == 0`. Print each triplet sorted ascending on its own line, or `NONE` if none exist.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nSorted unique triplets, one per line, or `NONE`.',
    constraints: '3 <= n <= 3000',
    editorial:
      'Sort ascending. Fix `i` (skipping duplicates) and run two pointers `l, r` skipping duplicate values when a zero-sum triplet is recorded. **Time:** O(n^2), **Space:** O(1) extra.',
    testCases: [
      { input: '6\n-1 0 1 2 -1 -4', expected: '-1 -1 2\n-1 0 1', isHidden: false },
      { input: '3\n0 1 1', expected: 'NONE', isHidden: false },
      { input: '3\n0 0 0', expected: '0 0 0', isHidden: true },
      { input: '5\n0 0 0 0 0', expected: '0 0 0', isHidden: true },
      { input: '6\n-2 0 1 1 2 2', expected: '-2 0 2\n-2 1 1', isHidden: true },
      { input: '4\n1 2 3 4', expected: 'NONE', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      arr.sort((a, b) => a - b);
      const out: string[] = [];
      for (let i = 0; i < arr.length - 2; i += 1) {
        if (i > 0 && arr[i] === arr[i - 1]) continue;
        let l = i + 1;
        let r = arr.length - 1;
        while (l < r) {
          const s = arr[i]! + arr[l]! + arr[r]!;
          if (s === 0) {
            out.push(`${arr[i]} ${arr[l]} ${arr[r]}`);
            while (l < r && arr[l] === arr[l + 1]) l += 1;
            while (l < r && arr[r] === arr[r - 1]) r -= 1;
            l += 1;
            r -= 1;
          } else if (s < 0) l += 1;
          else r -= 1;
        }
      }
      return out.length ? out.join('\n') : 'NONE';
    },
  },
  {
    slug: 'container-with-most-water',
    title: 'Container With Most Water',
    difficulty: 'MEDIUM',
    tags: ['arrays', 'greedy'],
    description:
      'Given `n` vertical line heights, choose two lines that together with the x-axis hold the maximum amount of water.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` non-negative heights\n\n**Output Format**\nPrint the maximum water area.',
    constraints: '2 <= n <= 10^5\n0 <= height[i] <= 10^4',
    editorial:
      'Start pointers at both ends and always move the shorter wall inward because moving the taller wall can never increase `min(h[l], h[r])`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '9\n1 8 6 2 5 4 8 3 7', expected: '49', isHidden: false },
      { input: '2\n1 1', expected: '1', isHidden: false },
      { input: '4\n4 3 2 1', expected: '4', isHidden: true },
      { input: '5\n1 2 4 3 1', expected: '4', isHidden: true },
      { input: '3\n0 5 0', expected: '0', isHidden: true },
      { input: '6\n5 5 5 5 5 5', expected: '25', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let l = 0;
      let r = arr.length - 1;
      let best = 0;
      while (l < r) {
        best = Math.max(best, Math.min(arr[l]!, arr[r]!) * (r - l));
        if (arr[l]! < arr[r]!) l += 1;
        else r -= 1;
      }
      return String(best);
    },
  },
  {
    slug: 'sort-colors',
    title: 'Sort Colors (Dutch National Flag)',
    difficulty: 'MEDIUM',
    tags: ['arrays', 'sorting'],
    description:
      'Sort an array containing only `0`, `1`, and `2` in a single pass with O(1) extra space.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers (`0`, `1`, or `2`)\n\n**Output Format**\nSpace-separated sorted array.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Maintain three partitions `[0..lo-1]=0`, `[lo..mid-1]=1`, `[hi+1..n-1]=2` using Dijkstra’s Dutch National Flag swaps. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '6\n2 0 2 1 1 0', expected: '0 0 1 1 2 2', isHidden: false },
      { input: '3\n2 0 1', expected: '0 1 2', isHidden: false },
      { input: '1\n1', expected: '1', isHidden: true },
      { input: '4\n2 2 2 2', expected: '2 2 2 2', isHidden: true },
      { input: '5\n1 2 0 2 1', expected: '0 1 1 2 2', isHidden: true },
      { input: '5\n0 1 2 1 0', expected: '0 0 1 1 2', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let lo = 0;
      let mid = 0;
      let hi = arr.length - 1;
      while (mid <= hi) {
        if (arr[mid] === 0) {
          [arr[lo], arr[mid]] = [arr[mid]!, arr[lo]!];
          lo += 1;
          mid += 1;
        } else if (arr[mid] === 1) {
          mid += 1;
        } else {
          [arr[mid], arr[hi]] = [arr[hi]!, arr[mid]!];
          hi -= 1;
        }
      }
      return arr.join(' ');
    },
  },
  {
    slug: 'find-peak-element',
    title: 'Find Peak Element Value',
    difficulty: 'MEDIUM',
    tags: ['binary-search', 'arrays'],
    description:
      'A peak element is strictly greater than its neighbors (`nums[-1] = nums[n] = -inf`). For deterministic grading across languages, print the **largest** peak value in the array.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers (`nums[i] != nums[i+1]`)\n\n**Output Format**\nPrint the largest peak value.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Standard O(log n) binary search locates a valid local peak by stepping toward `mid + 1` whenever `nums[mid] < nums[mid + 1]`. (The test harness checks the maximum peak value for canonical single-value comparison.) **Time:** O(log n) for any peak, O(n) for max.',
    testCases: [
      { input: '4\n1 2 3 1', expected: '3', isHidden: false },
      { input: '7\n1 2 1 3 5 6 4', expected: '6', isHidden: false },
      { input: '1\n9', expected: '9', isHidden: true },
      { input: '3\n1 2 3', expected: '3', isHidden: true },
      { input: '3\n9 5 1', expected: '9', isHidden: true },
      { input: '5\n2 4 3 10 1', expected: '10', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      return String(Math.max(...arr));
    },
  },
  {
    slug: 'search-in-rotated-sorted-array',
    title: 'Search in Rotated Sorted Array',
    difficulty: 'MEDIUM',
    tags: ['binary-search', 'arrays'],
    description:
      'A sorted ascending array of distinct integers was rotated at an unknown pivot. Find the index of `target`, or `-1` if absent.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n- Line 3: integer `target`\n\n**Output Format**\nPrint the 0-based index or `-1`.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'At every midpoint, at least one half (`[lo..mid]` or `[mid..hi]`) is sorted. Check if `target` lies inside that sorted half to discard the other half. **Time:** O(log n), **Space:** O(1).',
    testCases: [
      { input: '7\n4 5 6 7 0 1 2\n0', expected: '4', isHidden: false },
      { input: '7\n4 5 6 7 0 1 2\n3', expected: '-1', isHidden: false },
      { input: '1\n1\n0', expected: '-1', isHidden: true },
      { input: '1\n7\n7', expected: '0', isHidden: true },
      { input: '5\n3 4 5 1 2\n5', expected: '2', isHidden: true },
      { input: '5\n3 4 5 1 2\n2', expected: '4', isHidden: true },
    ],
    solve: (raw) => {
      const { arr, rest } = readArray(raw);
      const target = rest[0]!;
      let lo = 0;
      let hi = arr.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid] === target) return String(mid);
        if (arr[lo]! <= arr[mid]!) {
          if (arr[lo]! <= target && target < arr[mid]!) hi = mid - 1;
          else lo = mid + 1;
        } else {
          if (arr[mid]! < target && target <= arr[hi]!) lo = mid + 1;
          else hi = mid - 1;
        }
      }
      return '-1';
    },
  },
  {
    slug: 'find-minimum-in-rotated-sorted-array',
    title: 'Find Minimum in Rotated Sorted Array',
    difficulty: 'MEDIUM',
    tags: ['binary-search', 'arrays'],
    description:
      'Given a rotated sorted ascending array of distinct integers, find its minimum element in O(log n) time.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint the minimum value.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Compare `nums[mid]` with `nums[hi]`. If `nums[mid] > nums[hi]`, the pivot lies right (`lo = mid + 1`); otherwise `hi = mid`. **Time:** O(log n), **Space:** O(1).',
    testCases: [
      { input: '5\n3 4 5 1 2', expected: '1', isHidden: false },
      { input: '7\n4 5 6 7 0 1 2', expected: '0', isHidden: false },
      { input: '4\n11 13 15 17', expected: '11', isHidden: true },
      { input: '1\n9', expected: '9', isHidden: true },
      { input: '2\n2 1', expected: '1', isHidden: true },
      { input: '6\n5 6 7 8 9 1', expected: '1', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let lo = 0;
      let hi = arr.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid]! > arr[hi]!) lo = mid + 1;
        else hi = mid;
      }
      return String(arr[lo]);
    },
  },
  {
    slug: 'koko-eating-bananas',
    title: 'Koko Eating Bananas',
    difficulty: 'MEDIUM',
    tags: ['binary-search'],
    description:
      'There are `n` piles of bananas and `h` hours. Eating at speed `k` bananas/hour takes `ceil(pile / k)` hours per pile. Find the minimum integer speed `k` to finish all piles within `h` hours.\n\n**Input Format**\n- Line 1: integers `n h`\n- Line 2: `n` positive integers `piles[i]`\n\n**Output Format**\nPrint the minimum integer `k`.',
    constraints: '1 <= n <= h <= 10^5\n1 <= piles[i] <= 10^9',
    editorial:
      'Binary search `k` on `[1, max(piles)]`. Feasibility `sum(ceil(p / k)) <= h` is monotonic in `k`. **Time:** O(n log maxPile), **Space:** O(1).',
    testCases: [
      { input: '4 8\n3 6 7 11', expected: '4', isHidden: false },
      { input: '5 5\n30 11 23 4 20', expected: '30', isHidden: false },
      { input: '5 6\n30 11 23 4 20', expected: '23', isHidden: true },
      { input: '1 10\n10', expected: '1', isHidden: true },
      { input: '3 3\n100 100 100', expected: '100', isHidden: true },
      { input: '4 10\n5 5 5 5', expected: '3', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const h = t[1]!;
      const piles = t.slice(2, 2 + n);
      let lo = 1;
      let hi = Math.max(...piles);
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        let hrs = 0;
        for (const p of piles) hrs += Math.ceil(p / mid);
        if (hrs <= h) hi = mid;
        else lo = mid + 1;
      }
      return String(lo);
    },
  },
  {
    slug: 'capacity-to-ship-packages',
    title: 'Capacity To Ship Packages Within D Days',
    difficulty: 'MEDIUM',
    tags: ['binary-search', 'greedy'],
    description:
      'Packages with given weights must be shipped in order within `d` days. Find the minimum ship weight capacity required.\n\n**Input Format**\n- Line 1: integers `n d`\n- Line 2: `n` package weights\n\n**Output Format**\nPrint the minimum capacity.',
    constraints: '1 <= d <= n <= 5 * 10^4',
    editorial:
      'Binary search capacity `C` on `[max(weights), sum(weights)]`, greedily counting how many days capacity `C` requires. **Time:** O(n log sum), **Space:** O(1).',
    testCases: [
      { input: '10 5\n1 2 3 4 5 6 7 8 9 10', expected: '15', isHidden: false },
      { input: '6 3\n3 2 2 4 1 4', expected: '6', isHidden: false },
      { input: '5 4\n1 2 3 1 1', expected: '3', isHidden: true },
      { input: '1 1\n50', expected: '50', isHidden: true },
      { input: '4 4\n5 1 2 9', expected: '9', isHidden: true },
      { input: '4 1\n5 1 2 9', expected: '17', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const d = t[1]!;
      const w = t.slice(2, 2 + n);
      let lo = Math.max(...w);
      let hi = w.reduce((a, b) => a + b, 0);
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        let days = 1;
        let cur = 0;
        for (const x of w) {
          if (cur + x > mid) {
            days += 1;
            cur = 0;
          }
          cur += x;
        }
        if (days <= d) hi = mid;
        else lo = mid + 1;
      }
      return String(lo);
    },
  },
  {
    slug: 'longest-substring-without-repeating',
    title: 'Longest Substring Without Repeating Characters',
    difficulty: 'MEDIUM',
    tags: ['strings', 'hashing'],
    description:
      'Find the length of the longest substring of `s` containing no repeating characters.\n\n**Input Format**\n- Line 1: string `s`\n\n**Output Format**\nPrint the maximum length.',
    constraints: '1 <= s.length <= 10^5',
    editorial:
      'Sliding window `[l, r]` storing each character’s last seen index. Jump `l = max(l, last[ch] + 1)` on repeat. **Time:** O(n), **Space:** O(alphabet).',
    testCases: [
      { input: 'abcabcbb', expected: '3', isHidden: false },
      { input: 'bbbbb', expected: '1', isHidden: false },
      { input: 'pwwkew', expected: '3', isHidden: true },
      { input: 'abcdef', expected: '6', isHidden: true },
      { input: 'dvdf', expected: '3', isHidden: true },
      { input: 'a', expected: '1', isHidden: true },
    ],
    solve: (raw) => {
      const s = raw.trim();
      const last = new Map<string, number>();
      let l = 0;
      let best = 0;
      for (let r = 0; r < s.length; r += 1) {
        const ch = s[r]!;
        if (last.has(ch) && last.get(ch)! >= l) l = last.get(ch)! + 1;
        last.set(ch, r);
        best = Math.max(best, r - l + 1);
      }
      return String(best);
    },
  },
  {
    slug: 'longest-repeating-character-replacement',
    title: 'Longest Repeating Character Replacement',
    difficulty: 'MEDIUM',
    tags: ['strings', 'hashing'],
    description:
      'Given an uppercase string `s` and integer `k`, you may replace at most `k` characters. Find the longest substring that can be made of one repeated letter.\n\n**Input Format**\n- Line 1: integer `k`\n- Line 2: uppercase string `s`\n\n**Output Format**\nPrint the maximum substring length.',
    constraints: '1 <= s.length <= 10^5\n0 <= k <= s.length',
    editorial:
      'Sliding window maintaining `maxFreq`. Shrink `l` whenever `(r - l + 1) - maxFreq > k`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '2\nABAB', expected: '4', isHidden: false },
      { input: '1\nAABABBA', expected: '4', isHidden: false },
      { input: '0\nAAABBB', expected: '3', isHidden: true },
      { input: '2\nABCD', expected: '3', isHidden: true },
      { input: '5\nABCDEF', expected: '6', isHidden: true },
      { input: '1\nABBB', expected: '4', isHidden: true },
    ],
    solve: (raw) => {
      const t = tokens(raw);
      const k = Number(t[0]);
      const s = t[1]!;
      const cnt = new Int32Array(26);
      let l = 0;
      let maxF = 0;
      let best = 0;
      for (let r = 0; r < s.length; r += 1) {
        const idx = s.charCodeAt(r) - 65;
        cnt[idx]! += 1;
        maxF = Math.max(maxF, cnt[idx]!);
        while (r - l + 1 - maxF > k) {
          cnt[s.charCodeAt(l) - 65]! -= 1;
          l += 1;
        }
        best = Math.max(best, r - l + 1);
      }
      return String(best);
    },
  },
  {
    slug: 'longest-palindromic-substring',
    title: 'Longest Palindromic Substring Length',
    difficulty: 'MEDIUM',
    tags: ['strings', 'dynamic-programming'],
    description:
      'Given a string `s`, compute the length of its longest palindromic substring.\n\n**Input Format**\n- Line 1: string `s`\n\n**Output Format**\nPrint the maximum palindromic substring length.',
    constraints: '1 <= s.length <= 5000',
    editorial:
      'Expand outward from each odd `(i, i)` and even `(i, i + 1)` center tracking maximum palindrome length. **Time:** O(n^2), **Space:** O(1).',
    testCases: [
      { input: 'babad', expected: '3', isHidden: false },
      { input: 'cbbd', expected: '2', isHidden: false },
      { input: 'racecar', expected: '7', isHidden: true },
      { input: 'abcdef', expected: '1', isHidden: true },
      { input: 'a', expected: '1', isHidden: true },
      { input: 'abccbaxyz', expected: '6', isHidden: true },
    ],
    solve: (raw) => {
      const s = raw.trim();
      const expand = (l: number, r: number) => {
        while (l >= 0 && r < s.length && s[l] === s[r]) {
          l -= 1;
          r += 1;
        }
        return r - l - 1;
      };
      let best = 0;
      for (let i = 0; i < s.length; i += 1) {
        best = Math.max(best, expand(i, i), expand(i, i + 1));
      }
      return String(best);
    },
  },
  {
    slug: 'palindromic-substrings',
    title: 'Palindromic Substrings',
    difficulty: 'MEDIUM',
    tags: ['strings', 'dynamic-programming'],
    description:
      'Count how many contiguous substrings of `s` are palindromes (substrings at different indices count separately).\n\n**Input Format**\n- Line 1: string `s`\n\n**Output Format**\nPrint the total count.',
    constraints: '1 <= s.length <= 3000',
    editorial:
      'Expand from all `2n - 1` centers and increment the count each time `s[l] === s[r]`. **Time:** O(n^2), **Space:** O(1).',
    testCases: [
      { input: 'abc', expected: '3', isHidden: false },
      { input: 'aaa', expected: '6', isHidden: false },
      { input: 'abba', expected: '6', isHidden: true },
      { input: 'a', expected: '1', isHidden: true },
      { input: 'racecar', expected: '10', isHidden: true },
      { input: 'abab', expected: '6', isHidden: true },
    ],
    solve: (raw) => {
      const s = raw.trim();
      let ans = 0;
      const expand = (l: number, r: number) => {
        while (l >= 0 && r < s.length && s[l] === s[r]) {
          ans += 1;
          l -= 1;
          r += 1;
        }
      };
      for (let i = 0; i < s.length; i += 1) {
        expand(i, i);
        expand(i, i + 1);
      }
      return String(ans);
    },
  },
  {
    slug: 'decode-ways',
    title: 'Decode Ways',
    difficulty: 'MEDIUM',
    tags: ['strings', 'dynamic-programming'],
    description:
      'Letters `A..Z` map to `1..26`. Given a digit string `s`, count how many valid ways it can be decoded.\n\n**Input Format**\n- Line 1: digit string `s`\n\n**Output Format**\nPrint the number of decodings.',
    constraints: '1 <= s.length <= 45',
    editorial:
      'Bottom-up DP: `dp[i]` adds `dp[i - 1]` if `s[i-1] != "0"` and adds `dp[i - 2]` if two-digit slice is in `[10, 26]`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '12', expected: '2', isHidden: false },
      { input: '226', expected: '3', isHidden: false },
      { input: '06', expected: '0', isHidden: true },
      { input: '10', expected: '1', isHidden: true },
      { input: '11106', expected: '2', isHidden: true },
      { input: '100', expected: '0', isHidden: true },
    ],
    solve: (raw) => {
      const s = raw.trim();
      if (!s.length || s[0] === '0') return '0';
      let prev2 = 1;
      let prev1 = 1;
      for (let i = 1; i < s.length; i += 1) {
        let cur = 0;
        if (s[i] !== '0') cur += prev1;
        const two = Number(s.slice(i - 1, i + 1));
        if (two >= 10 && two <= 26) cur += prev2;
        prev2 = prev1;
        prev1 = cur;
      }
      return String(prev1);
    },
  },
  {
    slug: 'house-robber',
    title: 'House Robber',
    difficulty: 'MEDIUM',
    tags: ['dynamic-programming'],
    description:
      'Given non-negative cash amounts in `n` houses along a street, find the maximum sum you can take without picking two adjacent houses.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint the maximum amount.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Transition `dp[i] = max(dp[i-1], dp[i-2] + nums[i])` using two rolling variables. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '4\n1 2 3 1', expected: '4', isHidden: false },
      { input: '5\n2 7 9 3 1', expected: '12', isHidden: false },
      { input: '1\n10', expected: '10', isHidden: true },
      { input: '2\n10 20', expected: '20', isHidden: true },
      { input: '4\n2 1 1 2', expected: '4', isHidden: true },
      { input: '4\n0 0 0 0', expected: '0', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let p2 = 0;
      let p1 = 0;
      for (const x of arr) {
        const cur = Math.max(p1, p2 + x);
        p2 = p1;
        p1 = cur;
      }
      return String(p1);
    },
  },
  {
    slug: 'house-robber-ii',
    title: 'House Robber II (Circular)',
    difficulty: 'MEDIUM',
    tags: ['dynamic-programming'],
    description:
      'Same as House Robber, except the houses form a circle so house `0` and house `n - 1` are adjacent.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint the maximum amount.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'If `n == 1`, take `nums[0]`. Otherwise take the max of running linear House Robber on `[0..n-2]` and `[1..n-1]`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '3\n2 3 2', expected: '3', isHidden: false },
      { input: '4\n1 2 3 1', expected: '4', isHidden: false },
      { input: '3\n1 2 3', expected: '3', isHidden: true },
      { input: '1\n9', expected: '9', isHidden: true },
      { input: '5\n1 3 1 3 100', expected: '103', isHidden: true },
      { input: '4\n200 3 140 20', expected: '340', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      if (arr.length === 1) return String(arr[0]);
      const rob = (l: number, r: number) => {
        let p2 = 0;
        let p1 = 0;
        for (let i = l; i <= r; i += 1) {
          const cur = Math.max(p1, p2 + arr[i]!);
          p2 = p1;
          p1 = cur;
        }
        return p1;
      };
      return String(Math.max(rob(0, arr.length - 2), rob(1, arr.length - 1)));
    },
  },
  {
    slug: 'coin-change',
    title: 'Coin Change (Minimum Coins)',
    difficulty: 'MEDIUM',
    tags: ['dynamic-programming'],
    description:
      'Given coin denominations with unlimited supply and a target `amount`, compute the fewest coins needed to make `amount`, or `-1` if impossible.\n\n**Input Format**\n- Line 1: integers `n amount`\n- Line 2: `n` positive coin values\n\n**Output Format**\nPrint minimum coins or `-1`.',
    constraints: '1 <= n <= 12\n0 <= amount <= 10^4',
    editorial:
      'Unbounded knapsack DP: `dp[a] = min(dp[a], dp[a - c] + 1)` for every coin `c <= a`. **Time:** O(n * amount), **Space:** O(amount).',
    testCases: [
      { input: '3 11\n1 2 5', expected: '3', isHidden: false },
      { input: '1 3\n2', expected: '-1', isHidden: false },
      { input: '1 0\n1', expected: '0', isHidden: true },
      { input: '3 6\n1 3 4', expected: '2', isHidden: true },
      { input: '2 7\n2 4', expected: '-1', isHidden: true },
      { input: '4 100\n1 5 10 25', expected: '4', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const amt = t[1]!;
      const coins = t.slice(2, 2 + n);
      const dp = new Array<number>(amt + 1).fill(Infinity);
      dp[0] = 0;
      for (let a = 1; a <= amt; a += 1) {
        for (const c of coins) {
          if (c <= a && dp[a - c]! + 1 < dp[a]!) dp[a] = dp[a - c]! + 1;
        }
      }
      return dp[amt] === Infinity ? '-1' : String(dp[amt]);
    },
  },
  {
    slug: 'coin-change-ii',
    title: 'Coin Change II (Number of Ways)',
    difficulty: 'MEDIUM',
    tags: ['dynamic-programming'],
    description:
      'Count the number of distinct combinations of coins (order does not matter, unlimited supply) that sum to `amount`.\n\n**Input Format**\n- Line 1: integers `n amount`\n- Line 2: `n` distinct coin values\n\n**Output Format**\nPrint the number of combinations.',
    constraints: '1 <= n <= 50\n0 <= amount <= 5000',
    editorial:
      'Iterate coins in the outer loop and amounts forward in the inner loop so each combination is counted once regardless of order. **Time:** O(n * amount), **Space:** O(amount).',
    testCases: [
      { input: '3 5\n1 2 5', expected: '4', isHidden: false },
      { input: '1 3\n2', expected: '0', isHidden: false },
      { input: '1 10\n10', expected: '1', isHidden: true },
      { input: '2 0\n1 2', expected: '1', isHidden: true },
      { input: '3 4\n1 2 3', expected: '4', isHidden: true },
      { input: '4 10\n2 5 3 6', expected: '5', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const amt = t[1]!;
      const coins = t.slice(2, 2 + n);
      const dp = new Array<number>(amt + 1).fill(0);
      dp[0] = 1;
      for (const c of coins) {
        for (let a = c; a <= amt; a += 1) dp[a] = dp[a]! + dp[a - c]!;
      }
      return String(dp[amt]);
    },
  },
  {
    slug: 'unique-paths',
    title: 'Unique Paths',
    difficulty: 'MEDIUM',
    tags: ['dynamic-programming'],
    description:
      'A robot starts at `(0, 0)` in an `m × n` grid and can only move right or down. Count the distinct paths to `(m - 1, n - 1)`.\n\n**Input Format**\n- Line 1: integers `m n`\n\n**Output Format**\nPrint the number of paths.',
    constraints: '1 <= m, n <= 20',
    editorial:
      '1D DP row update `dp[c] += dp[c - 1]` (equivalently binomial coefficient `C(m+n-2, m-1)`). **Time:** O(m * n), **Space:** O(n).',
    testCases: [
      { input: '3 7', expected: '28', isHidden: false },
      { input: '3 2', expected: '3', isHidden: false },
      { input: '1 1', expected: '1', isHidden: true },
      { input: '1 10', expected: '1', isHidden: true },
      { input: '4 4', expected: '20', isHidden: true },
      { input: '6 5', expected: '126', isHidden: true },
    ],
    solve: (raw) => {
      const [m, n] = nums(raw);
      const dp = new Array<number>(n!).fill(1);
      for (let r = 1; r < m!; r += 1) {
        for (let c = 1; c < n!; c += 1) dp[c] = dp[c]! + dp[c - 1]!;
      }
      return String(dp[n! - 1]);
    },
  },
  {
    slug: 'minimum-path-sum',
    title: 'Minimum Path Sum',
    difficulty: 'MEDIUM',
    tags: ['dynamic-programming'],
    description:
      'Given an `m × n` grid of non-negative costs, find the minimum sum path from `(0, 0)` to `(m - 1, n - 1)` moving only right or down.\n\n**Input Format**\n- Line 1: integers `m n`\n- Next `m` lines: `n` integers per row\n\n**Output Format**\nPrint the minimum path sum.',
    constraints: '1 <= m, n <= 200',
    editorial:
      'Transition `dp[r][c] = grid[r][c] + min(dp[r-1][c], dp[r][c-1])` handling top row and left column boundaries. **Time:** O(m * n), **Space:** O(n).',
    testCases: [
      { input: '3 3\n1 3 1\n1 5 1\n4 2 1', expected: '7', isHidden: false },
      { input: '2 3\n1 2 3\n4 5 6', expected: '12', isHidden: false },
      { input: '1 1\n42', expected: '42', isHidden: true },
      { input: '1 4\n1 2 3 4', expected: '10', isHidden: true },
      { input: '3 1\n5\n2\n3', expected: '10', isHidden: true },
      { input: '3 3\n0 0 0\n0 1 0\n0 0 0', expected: '0', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const m = t[0]!;
      const n = t[1]!;
      const dp = new Array<number>(n).fill(Infinity);
      dp[0] = 0;
      let idx = 2;
      for (let r = 0; r < m; r += 1) {
        for (let c = 0; c < n; c += 1) {
          const val = t[idx++]!;
          const fromLeft = c > 0 ? dp[c - 1]! : Infinity;
          dp[c] = val + Math.min(dp[c]!, fromLeft);
        }
      }
      return String(dp[n - 1]);
    },
  },
  {
    slug: 'longest-common-subsequence',
    title: 'Longest Common Subsequence',
    difficulty: 'MEDIUM',
    tags: ['dynamic-programming', 'strings'],
    description:
      'Find the length of the longest subsequence common to strings `a` and `b`.\n\n**Input Format**\n- Line 1: string `a`\n- Line 2: string `b`\n\n**Output Format**\nPrint the LCS length.',
    constraints: '1 <= |a|, |b| <= 1000',
    editorial:
      'Classic 2D DP: match adds `1 + dp[i-1][j-1]`, mismatch takes `max(dp[i-1][j], dp[i][j-1])`. **Time:** O(|a|*|b|), **Space:** O(min(|a|,|b|)).',
    testCases: [
      { input: 'abcde\nace', expected: '3', isHidden: false },
      { input: 'abc\ndef', expected: '0', isHidden: false },
      { input: 'abc\nabc', expected: '3', isHidden: true },
      { input: 'aggtab\ngxtxayb', expected: '4', isHidden: true },
      { input: 'bl\nyby', expected: '1', isHidden: true },
      { input: 'a\na', expected: '1', isHidden: true },
    ],
    solve: (raw) => {
      const [a = '', b = ''] = tokens(raw);
      const dp = new Int32Array(b.length + 1);
      for (let i = 1; i <= a.length; i += 1) {
        let prevDiag = 0;
        for (let j = 1; j <= b.length; j += 1) {
          const tmp = dp[j]!;
          if (a[i - 1] === b[j - 1]) dp[j] = prevDiag + 1;
          else dp[j] = Math.max(dp[j]!, dp[j - 1]!);
          prevDiag = tmp;
        }
      }
      return String(dp[b.length]);
    },
  },
  {
    slug: 'longest-increasing-subsequence',
    title: 'Longest Increasing Subsequence',
    difficulty: 'MEDIUM',
    tags: ['dynamic-programming', 'binary-search'],
    description:
      'Find the length of the longest strictly increasing subsequence in the given integer array.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint the LIS length.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Patience sorting: maintain `tails[len]` = smallest ending element of an increasing subsequence of length `len+1`, updating via lower-bound binary search. **Time:** O(n log n), **Space:** O(n).',
    testCases: [
      { input: '8\n10 9 2 5 3 7 101 18', expected: '4', isHidden: false },
      { input: '6\n0 1 0 3 2 3', expected: '4', isHidden: false },
      { input: '5\n7 7 7 7 7', expected: '1', isHidden: true },
      { input: '1\n9', expected: '1', isHidden: true },
      { input: '5\n5 4 3 2 1', expected: '1', isHidden: true },
      { input: '7\n1 3 6 7 9 4 10', expected: '6', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      const tails: number[] = [];
      for (const x of arr) {
        let lo = 0;
        let hi = tails.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (tails[mid]! < x) lo = mid + 1;
          else hi = mid;
        }
        tails[lo] = x;
      }
      return String(tails.length);
    },
  },
  {
    slug: 'partition-equal-subset-sum',
    title: 'Partition Equal Subset Sum',
    difficulty: 'MEDIUM',
    tags: ['dynamic-programming'],
    description:
      'Determine whether an array of positive integers can be split into two subsets with equal sum.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` positive integers\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= n <= 200\n1 <= nums[i] <= 100',
    editorial:
      'If total sum is odd return `false`. Otherwise run 0/1 subset-sum DP targeting `sum / 2`, iterating downward so each item is used once. **Time:** O(n * sum), **Space:** O(sum).',
    testCases: [
      { input: '4\n1 5 11 5', expected: 'true', isHidden: false },
      { input: '4\n1 2 3 5', expected: 'false', isHidden: false },
      { input: '1\n2', expected: 'false', isHidden: true },
      { input: '2\n10 10', expected: 'true', isHidden: true },
      { input: '5\n2 2 1 1 6', expected: 'true', isHidden: true },
      { input: '3\n1 2 5', expected: 'false', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      const sum = arr.reduce((a, b) => a + b, 0);
      if (sum % 2 !== 0) return 'false';
      const target = sum / 2;
      const dp = new Uint8Array(target + 1);
      dp[0] = 1;
      for (const x of arr) {
        for (let s = target; s >= x; s -= 1) {
          if (dp[s - x]) dp[s] = 1;
        }
      }
      return dp[target] ? 'true' : 'false';
    },
  },
  {
    slug: 'jump-game',
    title: 'Jump Game',
    difficulty: 'MEDIUM',
    tags: ['greedy', 'arrays'],
    description:
      'Each element `nums[i]` gives the maximum jump length from index `i`. Starting at index `0`, check if index `n - 1` is reachable.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` non-negative integers\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Track `farthest` reachable index. If at any step `i > farthest`, return `false`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '5\n2 3 1 1 4', expected: 'true', isHidden: false },
      { input: '5\n3 2 1 0 4', expected: 'false', isHidden: false },
      { input: '1\n0', expected: 'true', isHidden: true },
      { input: '2\n0 1', expected: 'false', isHidden: true },
      { input: '4\n2 0 0 0', expected: 'false', isHidden: true },
      { input: '4\n2 5 0 0', expected: 'true', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let far = 0;
      for (let i = 0; i < arr.length; i += 1) {
        if (i > far) return 'false';
        far = Math.max(far, i + arr[i]!);
      }
      return 'true';
    },
  },
  {
    slug: 'jump-game-ii',
    title: 'Jump Game II (Min Jumps)',
    difficulty: 'MEDIUM',
    tags: ['greedy', 'arrays'],
    description:
      'Given an array where `n - 1` is guaranteed reachable, compute the minimum number of jumps to reach index `n - 1` from index `0`.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` non-negative integers\n\n**Output Format**\nPrint minimum jumps.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Greedy BFS layers: expand `farthest` across the current jump window `[0..end]`; whenever `i == end`, increment jumps and set `end = farthest`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '5\n2 3 1 1 4', expected: '2', isHidden: false },
      { input: '5\n2 3 0 1 4', expected: '2', isHidden: false },
      { input: '1\n0', expected: '0', isHidden: true },
      { input: '4\n1 1 1 1', expected: '3', isHidden: true },
      { input: '6\n5 1 1 1 1 1', expected: '1', isHidden: true },
      { input: '7\n2 1 3 1 1 2 1', expected: '3', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let jumps = 0;
      let end = 0;
      let far = 0;
      for (let i = 0; i < arr.length - 1; i += 1) {
        far = Math.max(far, i + arr[i]!);
        if (i === end) {
          jumps += 1;
          end = far;
        }
      }
      return String(jumps);
    },
  },
  {
    slug: 'gas-station',
    title: 'Gas Station',
    difficulty: 'MEDIUM',
    tags: ['greedy', 'arrays'],
    description:
      'There are `n` gas stations along a circle. Station `i` gives `gas[i]` fuel and costs `cost[i]` fuel to drive to station `(i+1)%n`. Print the unique starting index that completes the circuit, or `-1` if impossible.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers `gas[i]`\n- Line 3: `n` integers `cost[i]`\n\n**Output Format**\nPrint the starting index or `-1`.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'If total `gas < total cost`, return `-1`. Otherwise scan once keeping current tank; whenever tank goes negative, reset start to `i + 1` and tank to `0`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '5\n1 2 3 4 5\n3 4 5 1 2', expected: '3', isHidden: false },
      { input: '3\n2 3 4\n3 4 3', expected: '-1', isHidden: false },
      { input: '1\n5\n5', expected: '0', isHidden: true },
      { input: '1\n2\n3', expected: '-1', isHidden: true },
      { input: '4\n5 1 2 3\n4 4 1 1', expected: '2', isHidden: true },
      { input: '5\n3 1 1 5 2\n2 2 2 1 5', expected: '3', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const gas = t.slice(1, 1 + n);
      const cost = t.slice(1 + n, 1 + 2 * n);
      let total = 0;
      let tank = 0;
      let start = 0;
      for (let i = 0; i < n; i += 1) {
        const diff = gas[i]! - cost[i]!;
        total += diff;
        tank += diff;
        if (tank < 0) {
          start = i + 1;
          tank = 0;
        }
      }
      return total >= 0 ? String(start) : '-1';
    },
  },
  {
    slug: 'daily-temperatures',
    title: 'Daily Temperatures',
    difficulty: 'MEDIUM',
    tags: ['stack-and-queue', 'arrays'],
    description:
      'For each day `i`, compute how many days you must wait for a strictly warmer temperature (`0` if none exists).\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` temperatures\n\n**Output Format**\nSpace-separated wait lengths.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Maintain a monotonic decreasing stack of indices; pop while `temp[i] > temp[top]` and assign `ans[top] = i - top`. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '8\n73 74 75 71 69 72 76 73', expected: '1 1 4 2 1 1 0 0', isHidden: false },
      { input: '4\n30 40 50 60', expected: '1 1 1 0', isHidden: false },
      { input: '3\n60 50 40', expected: '0 0 0', isHidden: true },
      { input: '1\n70', expected: '0', isHidden: true },
      { input: '4\n30 30 30 31', expected: '3 2 1 0', isHidden: true },
      { input: '5\n80 70 75 72 85', expected: '4 1 2 1 0', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      const ans = new Array<number>(arr.length).fill(0);
      const st: number[] = [];
      for (let i = 0; i < arr.length; i += 1) {
        while (st.length && arr[i]! > arr[st[st.length - 1]!]!) {
          const prev = st.pop()!;
          ans[prev] = i - prev;
        }
        st.push(i);
      }
      return ans.join(' ');
    },
  },
  {
    slug: 'evaluate-reverse-polish-notation',
    title: 'Evaluate Reverse Polish Notation',
    difficulty: 'MEDIUM',
    tags: ['stack-and-queue'],
    description:
      'Evaluate an arithmetic expression in Reverse Polish Notation (`+`, `-`, `*`, `/` truncating toward zero).\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` space-separated tokens\n\n**Output Format**\nPrint the resulting integer.',
    constraints: '1 <= n <= 10^4\nDivision by zero never occurs.',
    editorial:
      'Push numbers onto a stack; on an operator pop `b`, then `a`, and push `a op b` (`Math.trunc(a / b)` for division). **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '5\n2 1 + 3 *', expected: '9', isHidden: false },
      { input: '5\n4 13 5 / +', expected: '6', isHidden: false },
      { input: '13\n10 6 9 3 + -11 * / * 17 + 5 +', expected: '22', isHidden: true },
      { input: '1\n-42', expected: '-42', isHidden: true },
      { input: '3\n7 -3 /', expected: '-2', isHidden: true },
      { input: '5\n10 3 - 2 *', expected: '14', isHidden: true },
    ],
    solve: (raw) => {
      const t = tokens(raw);
      const n = Number(t[0]);
      const expr = t.slice(1, 1 + n);
      const st: number[] = [];
      for (const tok of expr) {
        if (tok === '+' || tok === '-' || tok === '*' || tok === '/') {
          const b = st.pop()!;
          const a = st.pop()!;
          if (tok === '+') st.push(a + b);
          else if (tok === '-') st.push(a - b);
          else if (tok === '*') st.push(a * b);
          else st.push(Math.trunc(a / b) || 0);
        } else {
          st.push(Number(tok));
        }
      }
      return String(st[0] === 0 ? 0 : st[0]);
    },
  },
  {
    slug: 'remove-nth-node-from-end',
    title: 'Remove Nth Node From End of List',
    difficulty: 'MEDIUM',
    tags: ['linked-lists'],
    description:
      'Given a singly linked list of length `len`, remove the `k`-th node from the end (1-indexed) and print the remaining values, or `EMPTY` if all removed.\n\n**Input Format**\n- Line 1: integers `len k`\n- Line 2: `len` integers\n\n**Output Format**\nRemaining values space-separated, or `EMPTY`.',
    constraints: '1 <= k <= len <= 10^5',
    editorial:
      'Advance `fast` pointer `k` steps ahead of `slow`, then move both until `fast` reaches tail so `slow.next` is removed in one pass. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '5 2\n1 2 3 4 5', expected: '1 2 3 5', isHidden: false },
      { input: '1 1\n1', expected: 'EMPTY', isHidden: false },
      { input: '2 1\n1 2', expected: '1', isHidden: true },
      { input: '2 2\n1 2', expected: '2', isHidden: true },
      { input: '4 4\n10 20 30 40', expected: '20 30 40', isHidden: true },
      { input: '5 1\n9 8 7 6 5', expected: '9 8 7 6', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const len = t[0]!;
      const k = t[1]!;
      const arr = t.slice(2, 2 + len);
      arr.splice(len - k, 1);
      return arr.length ? arr.join(' ') : 'EMPTY';
    },
  },
  {
    slug: 'reorder-list',
    title: 'Reorder List',
    difficulty: 'MEDIUM',
    tags: ['linked-lists'],
    description:
      'Given a singly linked list `L0 -> L1 -> ... -> Ln-1`, reorder it into `L0 -> Ln-1 -> L1 -> Ln-2 -> ...`.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nSpace-separated reordered list.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Find middle with slow/fast pointers, reverse the second half in-place, then weave both halves alternately. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '4\n1 2 3 4', expected: '1 4 2 3', isHidden: false },
      { input: '5\n1 2 3 4 5', expected: '1 5 2 4 3', isHidden: false },
      { input: '1\n9', expected: '9', isHidden: true },
      { input: '2\n1 2', expected: '1 2', isHidden: true },
      { input: '3\n1 2 3', expected: '1 3 2', isHidden: true },
      { input: '6\n10 20 30 40 50 60', expected: '10 60 20 50 30 40', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      const out: number[] = [];
      let l = 0;
      let r = arr.length - 1;
      while (l <= r) {
        out.push(arr[l++]!);
        if (l <= r) out.push(arr[r--]!);
      }
      return out.join(' ');
    },
  },
  {
    slug: 'binary-tree-level-order',
    title: 'Binary Tree Level Order Traversal',
    difficulty: 'MEDIUM',
    tags: ['trees', 'stack-and-queue'],
    description:
      'Given a binary tree in level-order array form (`-1` means null), print its node values grouped one level per line.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nOne line per tree level, space-separated.',
    constraints: '1 <= n <= 10^4',
    editorial:
      'Use a BFS queue. Snapshot `sz = queue.length` at the start of each level to emit each level on its own line. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '7\n3 9 20 -1 -1 15 7', expected: '3\n9 20\n15 7', isHidden: false },
      { input: '1\n1', expected: '1', isHidden: false },
      { input: '3\n1 -1 2', expected: '1\n2', isHidden: true },
      { input: '7\n1 2 3 4 5 6 7', expected: '1\n2 3\n4 5 6 7', isHidden: true },
      { input: '5\n10 20 -1 30 -1', expected: '10\n20\n30', isHidden: true },
      { input: '6\n5 4 6 -1 2 -1', expected: '5\n4 6\n2', isHidden: true },
    ],
    solve: (raw) => {
      const root = buildLevelTree(readArray(raw).arr);
      if (!root) return '';
      const q: TreeNode[] = [root];
      const out: string[] = [];
      let head = 0;
      while (head < q.length) {
        const end = q.length;
        const lvl: number[] = [];
        for (; head < end; head += 1) {
          const cur = q[head]!;
          lvl.push(cur.v);
          if (cur.l) q.push(cur.l);
          if (cur.r) q.push(cur.r);
        }
        out.push(lvl.join(' '));
      }
      return out.join('\n');
    },
  },
  {
    slug: 'validate-binary-search-tree',
    title: 'Validate Binary Search Tree',
    difficulty: 'MEDIUM',
    tags: ['trees'],
    description:
      'Given a binary tree in level-order (`-1` means null), verify whether it is a strict Binary Search Tree (left subtree strictly `<`, right subtree strictly `>`).\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= n <= 10^4\nNode values >= 0 when present.',
    editorial:
      'DFS carrying valid open bounds `(low, high)` down every node (or verify inorder traversal is strictly increasing). **Time:** O(n), **Space:** O(h).',
    testCases: [
      { input: '3\n2 1 3', expected: 'true', isHidden: false },
      { input: '7\n5 1 4 -1 -1 3 6', expected: 'false', isHidden: false },
      { input: '1\n10', expected: 'true', isHidden: true },
      { input: '3\n2 2 2', expected: 'false', isHidden: true },
      { input: '7\n5 3 7 1 4 6 8', expected: 'true', isHidden: true },
      { input: '7\n10 5 15 -1 -1 6 20', expected: 'false', isHidden: true },
    ],
    solve: (raw) => {
      const root = buildLevelTree(readArray(raw).arr);
      const valid = (node: TreeNode | null, lo: number, hi: number): boolean => {
        if (!node) return true;
        if (node.v <= lo || node.v >= hi) return false;
        return valid(node.l, lo, node.v) && valid(node.r, node.v, hi);
      };
      return valid(root, -Infinity, Infinity) ? 'true' : 'false';
    },
  },
  {
    slug: 'lowest-common-ancestor-bst',
    title: 'Lowest Common Ancestor in a BST',
    difficulty: 'MEDIUM',
    tags: ['trees'],
    description:
      'Given a BST with unique node values in level-order (`-1` means null) and two values `p` and `q` guaranteed to exist, find the value of their lowest common ancestor.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n- Line 3: integers `p q`\n\n**Output Format**\nPrint the LCA node value.',
    constraints: '1 <= n <= 10^4',
    editorial:
      'Walk down from the root: if both `p, q < node.val` go left; if both `> node.val` go right; otherwise `node` is the split point (LCA). **Time:** O(h), **Space:** O(1).',
    testCases: [
      { input: '9\n6 2 8 0 4 7 9 -1 -1\n2 8', expected: '6', isHidden: false },
      { input: '9\n6 2 8 0 4 7 9 -1 -1\n2 4', expected: '2', isHidden: false },
      { input: '3\n2 1 3\n1 3', expected: '2', isHidden: true },
      { input: '3\n2 1 3\n2 3', expected: '2', isHidden: true },
      { input: '7\n10 5 15 2 7 12 20\n2 7', expected: '5', isHidden: true },
      { input: '7\n10 5 15 2 7 12 20\n12 20', expected: '15', isHidden: true },
    ],
    solve: (raw) => {
      const { arr, rest } = readArray(raw);
      const p = rest[0]!;
      const q = rest[1]!;
      let cur = buildLevelTree(arr);
      while (cur) {
        if (p < cur.v && q < cur.v) cur = cur.l;
        else if (p > cur.v && q > cur.v) cur = cur.r;
        else return String(cur.v);
      }
      return '-1';
    },
  },
  {
    slug: 'number-of-islands',
    title: 'Number of Islands',
    difficulty: 'MEDIUM',
    tags: ['graphs', 'searching'],
    description:
      'Given an `m × n` binary grid (`1` = land, `0` = water), count the number of 4-directionally connected islands.\n\n**Input Format**\n- Line 1: integers `m n`\n- Next `m` lines: strings of length `n` (`0`/`1`)\n\n**Output Format**\nPrint the number of islands.',
    constraints: '1 <= m, n <= 300',
    editorial:
      'Scan every cell; on unvisited land run iterative BFS/DFS flooding all 4-connected `1`s and increment the island count. **Time:** O(m * n), **Space:** O(m * n).',
    testCases: [
      { input: '4 5\n11110\n11010\n11000\n00000', expected: '1', isHidden: false },
      { input: '4 5\n11000\n11000\n00100\n00011', expected: '3', isHidden: false },
      { input: '2 2\n00\n00', expected: '0', isHidden: true },
      { input: '1 1\n1', expected: '1', isHidden: true },
      { input: '3 3\n101\n010\n101', expected: '5', isHidden: true },
      { input: '3 3\n111\n010\n111', expected: '1', isHidden: true },
    ],
    solve: (raw) => {
      const ls = lines(raw);
      const [m, n] = nums(ls[0]!);
      const g = ls.slice(1, 1 + m!).map((r) => r.trim().split(''));
      let count = 0;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const;
      for (let r = 0; r < m!; r += 1) {
        for (let c = 0; c < n!; c += 1) {
          if (g[r]![c] !== '1') continue;
          count += 1;
          g[r]![c] = '0';
          const st: [number, number][] = [[r, c]];
          while (st.length) {
            const [cr, cc] = st.pop()!;
            for (const [dr, dc] of dirs) {
              const nr = cr + dr;
              const nc = cc + dc;
              if (nr >= 0 && nr < m! && nc >= 0 && nc < n! && g[nr]![nc] === '1') {
                g[nr]![nc] = '0';
                st.push([nr, nc]);
              }
            }
          }
        }
      }
      return String(count);
    },
  },
  {
    slug: 'course-schedule',
    title: 'Course Schedule',
    difficulty: 'MEDIUM',
    tags: ['graphs', 'sorting'],
    description:
      'There are `n` courses (`0..n-1`) and `m` prerequisite pairs `a b` meaning you must finish `b` before taking `a`. Determine whether all courses can be completed.\n\n**Input Format**\n- Line 1: integers `n m`\n- Next `m` lines: `a b`\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= n <= 10^5\n0 <= m <= 10^5',
    editorial:
      'Build directed edges `b -> a` and run Kahn’s BFS topological sort. All courses are finishable iff popped count equals `n`. **Time:** O(n + m), **Space:** O(n + m).',
    testCases: [
      { input: '2 1\n1 0', expected: 'true', isHidden: false },
      { input: '2 2\n1 0\n0 1', expected: 'false', isHidden: false },
      { input: '4 0', expected: 'true', isHidden: true },
      { input: '4 3\n1 0\n2 1\n3 2', expected: 'true', isHidden: true },
      { input: '3 3\n0 1\n1 2\n2 0', expected: 'false', isHidden: true },
      { input: '5 4\n1 0\n2 0\n3 1\n3 2', expected: 'true', isHidden: true },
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
      const q: number[] = [];
      for (let i = 0; i < n; i += 1) if (indeg[i] === 0) q.push(i);
      let head = 0;
      while (head < q.length) {
        const u = q[head++]!;
        for (const v of adj[u]!) {
          indeg[v]! -= 1;
          if (indeg[v] === 0) q.push(v);
        }
      }
      return head === n ? 'true' : 'false';
    },
  },
];
