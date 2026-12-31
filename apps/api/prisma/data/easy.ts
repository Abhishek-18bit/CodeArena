import { nums, tokens, type ProblemSeedDef } from './types';

function readArray(raw: string): { n: number; arr: number[]; rest: number[] } {
  const t = nums(raw);
  const n = t[0] ?? 0;
  return { n, arr: t.slice(1, 1 + n), rest: t.slice(1 + n) };
}

export const EASY_PROBLEMS: ProblemSeedDef[] = [
  {
    slug: 'two-sum',
    title: 'Two Sum',
    difficulty: 'EASY',
    tags: ['arrays', 'hashing'],
    description:
      'Given an array of integers `nums` and an integer `target`, find the 0-based indices of the two distinct elements whose sum equals `target`.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` space-separated integers `nums[i]`\n- Line 3: integer `target`\n\n**Output Format**\nPrint two space-separated indices `i j` (`i < j`).',
    constraints: '2 <= n <= 10^4\n-10^9 <= nums[i], target <= 10^9\nExactly one valid pair exists.',
    editorial:
      'Traverse once with a hash map storing `value -> index`. For each `nums[i]`, check if `target - nums[i]` was already seen; if so print both indices. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '4\n2 7 11 15\n9', expected: '0 1', isHidden: false },
      { input: '3\n3 2 4\n6', expected: '1 2', isHidden: false },
      { input: '2\n3 3\n6', expected: '0 1', isHidden: true },
      { input: '5\n-1 -2 -3 -4 -5\n-8', expected: '2 4', isHidden: true },
      { input: '6\n10 22 5 75 65 80\n85', expected: '0 3', isHidden: true },
      { input: '4\n0 4 3 0\n0', expected: '0 3', isHidden: true },
    ],
    solve: (raw) => {
      const { arr, rest } = readArray(raw);
      const target = rest[0]!;
      const seen = new Map<number, number>();
      for (let i = 0; i < arr.length; i += 1) {
        const need = target - arr[i]!;
        if (seen.has(need)) return `${seen.get(need)} ${i}`;
        seen.set(arr[i]!, i);
      }
      return '-1 -1';
    },
  },
  {
    slug: 'valid-parentheses',
    title: 'Valid Parentheses',
    difficulty: 'EASY',
    tags: ['strings', 'stack-and-queue'],
    description:
      'Given a string `s` consisting of `(`, `)`, `{`, `}`, `[` and `]`, determine whether every opening bracket is closed by the same type in the correct order.\n\n**Input Format**\n- Line 1: string `s`\n\n**Output Format**\nPrint `true` if valid, otherwise `false`.',
    constraints: '1 <= s.length <= 10^4',
    editorial:
      'Push opening brackets onto a stack. When a closing bracket appears, verify the stack top matches its opener and pop it. Valid iff no mismatch occurs and the stack finishes empty. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '()[]{}', expected: 'true', isHidden: false },
      { input: '({[]})', expected: 'true', isHidden: false },
      { input: '(]', expected: 'false', isHidden: true },
      { input: '([)]', expected: 'false', isHidden: true },
      { input: '(((', expected: 'false', isHidden: true },
      { input: ']', expected: 'false', isHidden: true },
    ],
    solve: (raw) => {
      const s = raw.trim();
      const map: Record<string, string> = { ')': '(', '}': '{', ']': '[' };
      const st: string[] = [];
      for (const ch of s) {
        if (ch in map) {
          if (st.pop() !== map[ch]) return 'false';
        } else {
          st.push(ch);
        }
      }
      return st.length === 0 ? 'true' : 'false';
    },
  },
  {
    slug: 'best-time-to-buy-and-sell-stock',
    title: 'Best Time to Buy and Sell Stock',
    difficulty: 'EASY',
    tags: ['arrays', 'greedy'],
    description:
      'Given stock prices for `n` consecutive days, compute the maximum profit achievable from one buy followed by one sell on a later day. Print `0` if no profit is possible.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` space-separated integers `prices[i]`\n\n**Output Format**\nPrint a single integer: maximum profit.',
    constraints: '1 <= n <= 10^5\n0 <= prices[i] <= 10^4',
    editorial:
      'Track the minimum price seen so far (`minPrice`). At each day update `best = max(best, price - minPrice)` and `minPrice = min(minPrice, price)`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '6\n7 1 5 3 6 4', expected: '5', isHidden: false },
      { input: '5\n7 6 4 3 1', expected: '0', isHidden: false },
      { input: '1\n5', expected: '0', isHidden: true },
      { input: '4\n2 4 1 7', expected: '6', isHidden: true },
      { input: '5\n3 3 3 3 3', expected: '0', isHidden: true },
      { input: '6\n1 2 3 4 5 100', expected: '99', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let minP = Infinity;
      let best = 0;
      for (const p of arr) {
        if (p < minP) minP = p;
        else if (p - minP > best) best = p - minP;
      }
      return String(best);
    },
  },
  {
    slug: 'contains-duplicate',
    title: 'Contains Duplicate',
    difficulty: 'EASY',
    tags: ['arrays', 'hashing'],
    description:
      'Determine whether any value appears at least twice in the given integer array.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` space-separated integers\n\n**Output Format**\nPrint `true` if a duplicate exists, otherwise `false`.',
    constraints: '1 <= n <= 10^5\n-10^9 <= nums[i] <= 10^9',
    editorial:
      'Insert elements into a hash set and return `true` on the first collision. Alternatively sort in O(n log n) and check adjacent pairs. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '4\n1 2 3 1', expected: 'true', isHidden: false },
      { input: '4\n1 2 3 4', expected: 'false', isHidden: false },
      { input: '1\n42', expected: 'false', isHidden: true },
      { input: '5\n-1 -2 -3 -1 0', expected: 'true', isHidden: true },
      { input: '6\n10 20 30 40 50 60', expected: 'false', isHidden: true },
      { input: '2\n0 0', expected: 'true', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      return new Set(arr).size !== arr.length ? 'true' : 'false';
    },
  },
  {
    slug: 'valid-anagram',
    title: 'Valid Anagram',
    difficulty: 'EASY',
    tags: ['strings', 'hashing'],
    description:
      'Given two lowercase strings `s` and `t`, determine whether `t` is an anagram of `s`.\n\n**Input Format**\n- Line 1: string `s`\n- Line 2: string `t`\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= |s|, |t| <= 10^5\nLowercase English letters only.',
    editorial:
      'Verify lengths match, then maintain a 26-slot frequency delta array: increment for `s[i]` and decrement for `t[i]`. Every slot must finish at `0`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: 'anagram\nnagaram', expected: 'true', isHidden: false },
      { input: 'rat\ncar', expected: 'false', isHidden: false },
      { input: 'a\na', expected: 'true', isHidden: true },
      { input: 'ab\na', expected: 'false', isHidden: true },
      { input: 'listen\nsilent', expected: 'true', isHidden: true },
      { input: 'aabb\nabbb', expected: 'false', isHidden: true },
    ],
    solve: (raw) => {
      const [s = '', t = ''] = tokens(raw);
      if (s.length !== t.length) return 'false';
      const cnt = new Int32Array(26);
      for (let i = 0; i < s.length; i += 1) {
        cnt[s.charCodeAt(i) - 97]! += 1;
        cnt[t.charCodeAt(i) - 97]! -= 1;
      }
      return cnt.every((c) => c === 0) ? 'true' : 'false';
    },
  },
  {
    slug: 'valid-palindrome',
    title: 'Valid Palindrome',
    difficulty: 'EASY',
    tags: ['strings'],
    description:
      'Ignoring all non-alphanumeric characters and letter casing, determine if a string reads the same forward and backward.\n\n**Input Format**\n- Line 1: string `s` (may contain spaces and punctuation)\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= s.length <= 10^5',
    editorial:
      'Use two pointers from both ends, skipping non-alphanumeric characters and comparing lowercased values until they meet. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: 'A man, a plan, a canal: Panama', expected: 'true', isHidden: false },
      { input: 'race a car', expected: 'false', isHidden: false },
      { input: '   ', expected: 'true', isHidden: true },
      { input: '0P', expected: 'false', isHidden: true },
      { input: '12321', expected: 'true', isHidden: true },
      { input: 'No lemon, no melon!', expected: 'true', isHidden: true },
    ],
    solve: (raw) => {
      const clean = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
      let l = 0;
      let r = clean.length - 1;
      while (l < r) {
        if (clean[l] !== clean[r]) return 'false';
        l += 1;
        r -= 1;
      }
      return 'true';
    },
  },
  {
    slug: 'move-zeroes',
    title: 'Move Zeroes',
    difficulty: 'EASY',
    tags: ['arrays'],
    description:
      'Move all `0` values in the array to the end while keeping the relative order of non-zero elements unchanged.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` space-separated integers\n\n**Output Format**\nPrint the rearranged array as space-separated integers.',
    constraints: '1 <= n <= 10^5\n-10^9 <= nums[i] <= 10^9',
    editorial:
      'Maintain a write pointer `w = 0`. Swap every non-zero element into `nums[w]` and increment `w`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '5\n0 1 0 3 12', expected: '1 3 12 0 0', isHidden: false },
      { input: '1\n0', expected: '0', isHidden: false },
      { input: '4\n1 2 3 4', expected: '1 2 3 4', isHidden: true },
      { input: '4\n0 0 0 5', expected: '5 0 0 0', isHidden: true },
      { input: '6\n-1 0 2 0 -3 0', expected: '-1 2 -3 0 0 0', isHidden: true },
      { input: '3\n0 0 0', expected: '0 0 0', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let w = 0;
      for (let i = 0; i < arr.length; i += 1) {
        if (arr[i] !== 0) {
          const tmp = arr[w]!;
          arr[w] = arr[i]!;
          arr[i] = tmp;
          w += 1;
        }
      }
      return arr.join(' ');
    },
  },
  {
    slug: 'missing-number',
    title: 'Missing Number',
    difficulty: 'EASY',
    tags: ['arrays', 'hashing'],
    description:
      'Given `n` distinct integers taken from the range `[0, n]`, find the single missing number.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` space-separated distinct integers\n\n**Output Format**\nPrint the missing integer.',
    constraints: '1 <= n <= 10^5\n0 <= nums[i] <= n',
    editorial:
      'Subtract the array sum from Gauss formula `n * (n + 1) / 2` (or XOR all indices `0..n` with all values to avoid overflow). **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '3\n3 0 1', expected: '2', isHidden: false },
      { input: '2\n0 1', expected: '2', isHidden: false },
      { input: '9\n9 6 4 2 3 5 7 0 1', expected: '8', isHidden: true },
      { input: '1\n1', expected: '0', isHidden: true },
      { input: '1\n0', expected: '1', isHidden: true },
      { input: '5\n5 4 2 1 0', expected: '3', isHidden: true },
    ],
    solve: (raw) => {
      const { n, arr } = readArray(raw);
      let x = n;
      for (let i = 0; i < n; i += 1) x ^= i ^ arr[i]!;
      return String(x);
    },
  },
  {
    slug: 'single-number',
    title: 'Single Number',
    difficulty: 'EASY',
    tags: ['arrays'],
    description:
      'Every element in the array appears twice except for one element that appears once. Find that unique element.\n\n**Input Format**\n- Line 1: integer `n` (odd)\n- Line 2: `n` space-separated integers\n\n**Output Format**\nPrint the unique integer.',
    constraints: '1 <= n <= 10^5\n-10^9 <= nums[i] <= 10^9',
    editorial:
      'XOR all elements together. Because `a ^ a = 0` and `a ^ 0 = a`, every paired element cancels leaving only the unique number. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '3\n2 2 1', expected: '1', isHidden: false },
      { input: '5\n4 1 2 1 2', expected: '4', isHidden: false },
      { input: '1\n-7', expected: '-7', isHidden: true },
      { input: '5\n0 5 0 9 9', expected: '5', isHidden: true },
      { input: '7\n-3 8 8 11 -3 11 42', expected: '42', isHidden: true },
      { input: '3\n100 100 0', expected: '0', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      return String(arr.reduce((a, b) => a ^ b, 0));
    },
  },
  {
    slug: 'majority-element',
    title: 'Majority Element',
    difficulty: 'EASY',
    tags: ['arrays', 'hashing'],
    description:
      'Find the element that appears strictly more than `floor(n / 2)` times in the array. Such an element is guaranteed to exist.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` space-separated integers\n\n**Output Format**\nPrint the majority element.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Apply Boyer–Moore Majority Voting: keep a candidate and counter; reset candidate when counter hits `0`, increment on match, decrement otherwise. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '3\n3 2 3', expected: '3', isHidden: false },
      { input: '7\n2 2 1 1 1 2 2', expected: '2', isHidden: false },
      { input: '1\n99', expected: '99', isHidden: true },
      { input: '5\n-1 -1 2 -1 3', expected: '-1', isHidden: true },
      { input: '5\n7 7 7 1 2', expected: '7', isHidden: true },
      { input: '9\n1 2 3 1 1 1 4 1 5', expected: '1', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let cand = 0;
      let count = 0;
      for (const x of arr) {
        if (count === 0) cand = x;
        count += x === cand ? 1 : -1;
      }
      return String(cand);
    },
  },
  {
    slug: 'remove-duplicates-from-sorted-array',
    title: 'Remove Duplicates from Sorted Array',
    difficulty: 'EASY',
    tags: ['arrays', 'sorting'],
    description:
      'Given a sorted non-decreasing integer array, keep only the unique values in sorted order.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` sorted integers\n\n**Output Format**\nPrint the deduplicated array on one line (space-separated).',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Use two pointers: keep `w` at the last unique index and copy `nums[i]` to `nums[++w]` whenever `nums[i] !== nums[w]`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '3\n1 1 2', expected: '1 2', isHidden: false },
      { input: '10\n0 0 1 1 1 2 2 3 3 4', expected: '0 1 2 3 4', isHidden: false },
      { input: '1\n5', expected: '5', isHidden: true },
      { input: '4\n7 7 7 7', expected: '7', isHidden: true },
      { input: '5\n-5 -5 -1 0 0', expected: '-5 -1 0', isHidden: true },
      { input: '3\n1 2 3', expected: '1 2 3', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      const out: number[] = [];
      for (const x of arr) {
        if (out.length === 0 || out[out.length - 1] !== x) out.push(x);
      }
      return out.join(' ');
    },
  },
  {
    slug: 'merge-sorted-arrays',
    title: 'Merge Two Sorted Arrays',
    difficulty: 'EASY',
    tags: ['arrays', 'sorting'],
    description:
      'Given two sorted non-decreasing integer arrays of lengths `n` and `m`, merge them into a single sorted array.\n\n**Input Format**\n- Line 1: integers `n m`\n- Line 2: `n` sorted integers (`0` lines if `n = 0`)\n- Line 3: `m` sorted integers\n\n**Output Format**\nPrint the `n + m` merged integers space-separated.',
    constraints: '0 <= n, m <= 10^5\nn + m >= 1',
    editorial:
      'Walk two pointers `i` and `j`, always appending the smaller head element, then flush any remaining tail. **Time:** O(n + m), **Space:** O(n + m).',
    testCases: [
      { input: '3 3\n1 2 4\n1 3 4', expected: '1 1 2 3 4 4', isHidden: false },
      { input: '2 3\n-5 0\n-3 2 9', expected: '-5 -3 0 2 9', isHidden: false },
      { input: '0 3\n1 2 3', expected: '1 2 3', isHidden: true },
      { input: '3 0\n7 8 9', expected: '7 8 9', isHidden: true },
      { input: '4 2\n1 5 9 10\n2 3', expected: '1 2 3 5 9 10', isHidden: true },
      { input: '2 2\n5 5\n5 5', expected: '5 5 5 5', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const m = t[1]!;
      const a = t.slice(2, 2 + n);
      const b = t.slice(2 + n, 2 + n + m);
      const out: number[] = [];
      let i = 0;
      let j = 0;
      while (i < a.length && j < b.length) {
        if (a[i]! <= b[j]!) out.push(a[i++]!);
        else out.push(b[j++]!);
      }
      while (i < a.length) out.push(a[i++]!);
      while (j < b.length) out.push(b[j++]!);
      return out.join(' ');
    },
  },
  {
    slug: 'intersection-of-two-arrays',
    title: 'Intersection of Two Arrays',
    difficulty: 'EASY',
    tags: ['arrays', 'hashing', 'sorting'],
    description:
      'Print the unique elements common to both arrays in ascending sorted order. Print `-1` if no common elements exist.\n\n**Input Format**\n- Line 1: integers `n m`\n- Line 2: `n` integers\n- Line 3: `m` integers\n\n**Output Format**\nSpace-separated unique common elements sorted ascending, or `-1`.',
    constraints: '1 <= n, m <= 10^5',
    editorial:
      'Put array `A` into a hash set, iterate `B` collecting hits in a result set, then sort the unique result. **Time:** O(n + m + k log k), **Space:** O(n).',
    testCases: [
      { input: '4 2\n1 2 2 1\n2 2', expected: '2', isHidden: false },
      { input: '3 5\n4 9 5\n9 4 9 8 4', expected: '4 9', isHidden: false },
      { input: '3 3\n1 2 3\n4 5 6', expected: '-1', isHidden: true },
      { input: '1 1\n0\n0', expected: '0', isHidden: true },
      { input: '5 4\n-1 -2 3 4 -1\n4 -1 8 3', expected: '-1 3 4', isHidden: true },
      { input: '4 4\n10 20 30 40\n40 30 20 10', expected: '10 20 30 40', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const m = t[1]!;
      const setA = new Set(t.slice(2, 2 + n));
      const hit = new Set<number>();
      for (const x of t.slice(2 + n, 2 + n + m)) {
        if (setA.has(x)) hit.add(x);
      }
      return hit.size ? [...hit].sort((a, b) => a - b).join(' ') : '-1';
    },
  },
  {
    slug: 'plus-one',
    title: 'Plus One',
    difficulty: 'EASY',
    tags: ['arrays'],
    description:
      'A non-negative integer is given as an array of decimal digits (most significant first). Increment it by `1` and print the resulting digits.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` digits `0..9`\n\n**Output Format**\nSpace-separated resulting digits.',
    constraints: '1 <= n <= 10^4\nNo leading zeroes unless the number is 0.',
    editorial:
      'Scan from right to left adding carry `1`. Return immediately once a digit becomes `< 10`; otherwise prepend `1` at the front. **Time:** O(n), **Space:** O(1) extra.',
    testCases: [
      { input: '3\n1 2 3', expected: '1 2 4', isHidden: false },
      { input: '3\n9 9 9', expected: '1 0 0 0', isHidden: false },
      { input: '1\n0', expected: '1', isHidden: true },
      { input: '1\n9', expected: '1 0', isHidden: true },
      { input: '4\n4 3 2 9', expected: '4 3 3 0', isHidden: true },
      { input: '5\n1 9 9 9 9', expected: '2 0 0 0 0', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      for (let i = arr.length - 1; i >= 0; i -= 1) {
        if (arr[i]! < 9) {
          arr[i]! += 1;
          return arr.join(' ');
        }
        arr[i] = 0;
      }
      return `1 ${arr.join(' ')}`;
    },
  },
  {
    slug: 'rotate-array',
    title: 'Rotate Array',
    difficulty: 'EASY',
    tags: ['arrays'],
    description:
      'Rotate an integer array to the right by `k` steps.\n\n**Input Format**\n- Line 1: integers `n k`\n- Line 2: `n` integers\n\n**Output Format**\nSpace-separated rotated array.',
    constraints: '1 <= n <= 10^5\n0 <= k <= 10^9',
    editorial:
      'Reduce `k %= n`. Reverse the entire array, then reverse `[0..k-1]`, then reverse `[k..n-1]`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '7 3\n1 2 3 4 5 6 7', expected: '5 6 7 1 2 3 4', isHidden: false },
      { input: '4 2\n-1 -100 3 99', expected: '3 99 -1 -100', isHidden: false },
      { input: '3 0\n1 2 3', expected: '1 2 3', isHidden: true },
      { input: '3 6\n1 2 3', expected: '1 2 3', isHidden: true },
      { input: '5 7\n1 2 3 4 5', expected: '4 5 1 2 3', isHidden: true },
      { input: '1 100\n9', expected: '9', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const k = t[1]! % n;
      const arr = t.slice(2, 2 + n);
      return [...arr.slice(n - k), ...arr.slice(0, n - k)].join(' ');
    },
  },
  {
    slug: 'climbing-stairs',
    title: 'Climbing Stairs',
    difficulty: 'EASY',
    tags: ['dynamic-programming'],
    description:
      'You are climbing a staircase of `n` steps. Each move you can climb `1` or `2` steps. Count how many distinct ways reach the top.\n\n**Input Format**\n- Line 1: integer `n`\n\n**Output Format**\nPrint the number of distinct ways.',
    constraints: '1 <= n <= 45',
    editorial:
      'Ways satisfy `dp[i] = dp[i - 1] + dp[i - 2]` with `dp[1] = 1, dp[2] = 2`. Keep only the last two states. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '2', expected: '2', isHidden: false },
      { input: '3', expected: '3', isHidden: false },
      { input: '1', expected: '1', isHidden: true },
      { input: '5', expected: '8', isHidden: true },
      { input: '10', expected: '89', isHidden: true },
      { input: '30', expected: '1346269', isHidden: true },
    ],
    solve: (raw) => {
      const n = Number(raw.trim());
      let a = 1;
      let b = 1;
      for (let i = 2; i <= n; i += 1) {
        const next = a + b;
        a = b;
        b = next;
      }
      return String(b);
    },
  },
  {
    slug: 'min-cost-climbing-stairs',
    title: 'Min Cost Climbing Stairs',
    difficulty: 'EASY',
    tags: ['dynamic-programming'],
    description:
      'Each step `i` has cost `cost[i]`. Once you pay it, you may climb `1` or `2` steps. Starting at step `0` or `1`, find the minimum cost to reach past the last step.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers `cost[i]`\n\n**Output Format**\nPrint the minimum total cost.',
    constraints: '2 <= n <= 10^5\n0 <= cost[i] <= 999',
    editorial:
      'Define `dp[i]` as min cost to reach index `i`: `dp[i] = min(dp[i-1] + cost[i-1], dp[i-2] + cost[i-2])`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '3\n10 15 20', expected: '15', isHidden: false },
      { input: '10\n1 100 1 1 1 100 1 1 100 1', expected: '6', isHidden: false },
      { input: '2\n0 0', expected: '0', isHidden: true },
      { input: '2\n5 10', expected: '5', isHidden: true },
      { input: '4\n1 2 3 4', expected: '4', isHidden: true },
      { input: '5\n10 1 10 1 10', expected: '2', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let prev2 = 0;
      let prev1 = 0;
      for (let i = 2; i <= arr.length; i += 1) {
        const cur = Math.min(prev1 + arr[i - 1]!, prev2 + arr[i - 2]!);
        prev2 = prev1;
        prev1 = cur;
      }
      return String(prev1);
    },
  },
  {
    slug: 'longest-common-prefix',
    title: 'Longest Common Prefix',
    difficulty: 'EASY',
    tags: ['strings'],
    description:
      'Find the longest common prefix string shared by all `n` words. Print `""` if none exists.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` space-separated strings\n\n**Output Format**\nPrint the prefix, or `""` (two quotes) if empty.',
    constraints: '1 <= n <= 200\n1 <= word.length <= 200',
    editorial:
      'Start with `prefix = words[0]`. For each remaining word shorten `prefix` from the right until `word.startsWith(prefix)`. **Time:** O(total characters), **Space:** O(1).',
    testCases: [
      { input: '3\nflower flow flight', expected: 'fl', isHidden: false },
      { input: '3\ndog racecar car', expected: '""', isHidden: false },
      { input: '1\nsolo', expected: 'solo', isHidden: true },
      { input: '3\ninterspecies interstellar interstate', expected: 'inters', isHidden: true },
      { input: '2\nab abc', expected: 'ab', isHidden: true },
      { input: '3\nsame same same', expected: 'same', isHidden: true },
    ],
    solve: (raw) => {
      const t = tokens(raw);
      const n = Number(t[0]);
      const words = t.slice(1, 1 + n);
      let pre = words[0] ?? '';
      for (let i = 1; i < words.length; i += 1) {
        while (!words[i]!.startsWith(pre)) {
          pre = pre.slice(0, -1);
          if (!pre) return '""';
        }
      }
      return pre || '""';
    },
  },
  {
    slug: 'reverse-words-in-a-string',
    title: 'Reverse Words in a String',
    difficulty: 'EASY',
    tags: ['strings'],
    description:
      'Reverse the order of words in a sentence, collapsing extra leading/trailing/multiple spaces into single spaces.\n\n**Input Format**\n- Line 1: a sentence `s`\n\n**Output Format**\nPrint the reversed words separated by single spaces.',
    constraints: '1 <= s.length <= 10^5',
    editorial:
      'Trim, split on whitespace runs, reverse the word list, and join by a single space. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: 'the sky is blue', expected: 'blue is sky the', isHidden: false },
      { input: '  hello   world  ', expected: 'world hello', isHidden: false },
      { input: 'a', expected: 'a', isHidden: true },
      { input: 'code   arena  fast', expected: 'fast arena code', isHidden: true },
      { input: 'one two three four', expected: 'four three two one', isHidden: true },
      { input: '  single  ', expected: 'single', isHidden: true },
    ],
    solve: (raw) => tokens(raw).reverse().join(' '),
  },
  {
    slug: 'first-unique-character',
    title: 'First Unique Character in a String',
    difficulty: 'EASY',
    tags: ['strings', 'hashing'],
    description:
      'Find the 0-based index of the first non-repeating lowercase character in `s`. Print `-1` if none exists.\n\n**Input Format**\n- Line 1: string `s`\n\n**Output Format**\nPrint an integer index or `-1`.',
    constraints: '1 <= s.length <= 10^5',
    editorial:
      'Count character frequencies in a 26-element array, then scan `s` left to right and return the first index whose count is `1`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: 'leetcode', expected: '0', isHidden: false },
      { input: 'loveleetcode', expected: '2', isHidden: false },
      { input: 'aabb', expected: '-1', isHidden: true },
      { input: 'z', expected: '0', isHidden: true },
      { input: 'aabbccdde', expected: '8', isHidden: true },
      { input: 'abcabc', expected: '-1', isHidden: true },
    ],
    solve: (raw) => {
      const s = raw.trim();
      const cnt = new Int32Array(26);
      for (let i = 0; i < s.length; i += 1) cnt[s.charCodeAt(i) - 97]! += 1;
      for (let i = 0; i < s.length; i += 1) {
        if (cnt[s.charCodeAt(i) - 97] === 1) return String(i);
      }
      return '-1';
    },
  },
  {
    slug: 'ransom-note',
    title: 'Ransom Note',
    difficulty: 'EASY',
    tags: ['strings', 'hashing'],
    description:
      'Return `true` if string `ransom` can be constructed using letters from `magazine` (each letter used at most once), else `false`.\n\n**Input Format**\n- Line 1: string `ransom`\n- Line 2: string `magazine`\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= |ransom|, |magazine| <= 10^5',
    editorial:
      'Count characters in `magazine`. Decrement for each character in `ransom`; if any count drops below `0`, return `false`. **Time:** O(n + m), **Space:** O(1).',
    testCases: [
      { input: 'a\nb', expected: 'false', isHidden: false },
      { input: 'aa\naab', expected: 'true', isHidden: false },
      { input: 'aa\nab', expected: 'false', isHidden: true },
      { input: 'code\nencoded', expected: 'true', isHidden: true },
      { input: 'zz\nz', expected: 'false', isHidden: true },
      { input: 'abc\ncba', expected: 'true', isHidden: true },
    ],
    solve: (raw) => {
      const [r = '', m = ''] = tokens(raw);
      const cnt = new Int32Array(26);
      for (let i = 0; i < m.length; i += 1) cnt[m.charCodeAt(i) - 97]! += 1;
      for (let i = 0; i < r.length; i += 1) {
        const idx = r.charCodeAt(i) - 97;
        cnt[idx]! -= 1;
        if (cnt[idx]! < 0) return 'false';
      }
      return 'true';
    },
  },
  {
    slug: 'is-subsequence',
    title: 'Is Subsequence',
    difficulty: 'EASY',
    tags: ['strings', 'searching'],
    description:
      'Determine whether string `s` is a subsequence of string `t`.\n\n**Input Format**\n- Line 1: string `s`\n- Line 2: string `t`\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= |s|, |t| <= 10^5',
    editorial:
      'Advance pointer `i` in `s` whenever `t[j] === s[i]`. Return `i === s.length` after scanning `t`. **Time:** O(|t|), **Space:** O(1).',
    testCases: [
      { input: 'abc\nahbgdc', expected: 'true', isHidden: false },
      { input: 'axc\nahbgdc', expected: 'false', isHidden: false },
      { input: 'a\na', expected: 'true', isHidden: true },
      { input: 'abc\nab', expected: 'false', isHidden: true },
      { input: 'ace\nabcde', expected: 'true', isHidden: true },
      { input: 'aec\nabcde', expected: 'false', isHidden: true },
    ],
    solve: (raw) => {
      const [s = '', t = ''] = tokens(raw);
      let i = 0;
      for (let j = 0; j < t.length && i < s.length; j += 1) {
        if (t[j] === s[i]) i += 1;
      }
      return i === s.length ? 'true' : 'false';
    },
  },
  {
    slug: 'isomorphic-strings',
    title: 'Isomorphic Strings',
    difficulty: 'EASY',
    tags: ['strings', 'hashing'],
    description:
      'Two strings `s` and `t` of equal length are isomorphic if there is a one-to-one mapping between characters of `s` and `t` preserving order.\n\n**Input Format**\n- Line 1: string `s`\n- Line 2: string `t`\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= |s| = |t| <= 10^5',
    editorial:
      'Maintain two maps `s -> t` and `t -> s` to guarantee a bijection (neither many-to-one nor one-to-many). **Time:** O(n), **Space:** O(alphabet).',
    testCases: [
      { input: 'egg\nadd', expected: 'true', isHidden: false },
      { input: 'foo\nbar', expected: 'false', isHidden: false },
      { input: 'paper\ntitle', expected: 'true', isHidden: true },
      { input: 'ab\naa', expected: 'false', isHidden: true },
      { input: 'badc\nbaba', expected: 'false', isHidden: true },
      { input: 'x\ny', expected: 'true', isHidden: true },
    ],
    solve: (raw) => {
      const [s = '', t = ''] = tokens(raw);
      if (s.length !== t.length) return 'false';
      const st = new Map<string, string>();
      const ts = new Map<string, string>();
      for (let i = 0; i < s.length; i += 1) {
        const a = s[i]!;
        const b = t[i]!;
        if ((st.has(a) && st.get(a) !== b) || (ts.has(b) && ts.get(b) !== a)) return 'false';
        st.set(a, b);
        ts.set(b, a);
      }
      return 'true';
    },
  },
  {
    slug: 'search-insert-position',
    title: 'Search Insert Position',
    difficulty: 'EASY',
    tags: ['arrays', 'binary-search', 'searching'],
    description:
      'Given a sorted array of distinct integers and a target, print the index if found, otherwise the index where it would be inserted to keep the array sorted.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` sorted distinct integers\n- Line 3: integer `target`\n\n**Output Format**\nPrint the 0-based index.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Standard lower-bound binary search: move `hi = mid` when `nums[mid] >= target`, else `lo = mid + 1`. Return `lo`. **Time:** O(log n), **Space:** O(1).',
    testCases: [
      { input: '4\n1 3 5 6\n5', expected: '2', isHidden: false },
      { input: '4\n1 3 5 6\n2', expected: '1', isHidden: false },
      { input: '4\n1 3 5 6\n7', expected: '4', isHidden: true },
      { input: '4\n1 3 5 6\n0', expected: '0', isHidden: true },
      { input: '1\n10\n10', expected: '0', isHidden: true },
      { input: '1\n10\n11', expected: '1', isHidden: true },
    ],
    solve: (raw) => {
      const { arr, rest } = readArray(raw);
      const target = rest[0]!;
      let lo = 0;
      let hi = arr.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid]! >= target) hi = mid;
        else lo = mid + 1;
      }
      return String(lo);
    },
  },
  {
    slug: 'first-bad-version',
    title: 'First Bad Version (Threshold Search)',
    difficulty: 'EASY',
    tags: ['binary-search', 'searching'],
    description:
      'Given a sorted binary status array of `n` builds (`0` = good, `1` = bad) where every build after the first bad build is also bad, find the 0-based index of the first bad build (or `-1` if all are good).\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers (`0` or `1`)\n\n**Output Format**\nPrint the 0-based index or `-1`.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Binary search for the leftmost `1`. If `lo == n` then all builds are good (`-1`). **Time:** O(log n), **Space:** O(1).',
    testCases: [
      { input: '5\n0 0 0 1 1', expected: '3', isHidden: false },
      { input: '4\n0 0 0 0', expected: '-1', isHidden: false },
      { input: '1\n1', expected: '0', isHidden: true },
      { input: '1\n0', expected: '-1', isHidden: true },
      { input: '6\n1 1 1 1 1 1', expected: '0', isHidden: true },
      { input: '6\n0 0 0 0 0 1', expected: '5', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let lo = 0;
      let hi = arr.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid] === 1) hi = mid;
        else lo = mid + 1;
      }
      return lo === arr.length ? '-1' : String(lo);
    },
  },
  {
    slug: 'sqrt-floor',
    title: 'Integer Square Root',
    difficulty: 'EASY',
    tags: ['binary-search', 'searching'],
    description:
      'Given a non-negative integer `x`, compute `floor(sqrt(x))` without calling built-in floating-point square root functions.\n\n**Input Format**\n- Line 1: integer `x`\n\n**Output Format**\nPrint `floor(sqrt(x))`.',
    constraints: '0 <= x <= 10^12',
    editorial:
      'Binary search `mid` on `[0, min(x, 10^6)]` checking `mid * mid <= x` using 64-bit integers. **Time:** O(log x), **Space:** O(1).',
    testCases: [
      { input: '4', expected: '2', isHidden: false },
      { input: '8', expected: '2', isHidden: false },
      { input: '0', expected: '0', isHidden: true },
      { input: '1', expected: '1', isHidden: true },
      { input: '2147395599', expected: '46339', isHidden: true },
      { input: '1000000000000', expected: '1000000', isHidden: true },
    ],
    solve: (raw) => {
      const x = BigInt(raw.trim());
      let lo = 0n;
      let hi = x < 2_000_000n ? x : 2_000_000n;
      let ans = 0n;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1n;
        if (mid * mid <= x) {
          ans = mid;
          lo = mid + 1n;
        } else {
          hi = mid - 1n;
        }
      }
      return ans.toString();
    },
  },
  {
    slug: 'reverse-linked-list',
    title: 'Reverse Linked List',
    difficulty: 'EASY',
    tags: ['linked-lists'],
    description:
      'A singly linked list is serialized as its length `n` followed by node values from head to tail. Reverse the list and print its values.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint the reversed node values separated by spaces.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Iteratively rewire each node `curr.next = prev` while advancing `prev` and `curr` (equivalent to reversing sequence in-place). **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '5\n1 2 3 4 5', expected: '5 4 3 2 1', isHidden: false },
      { input: '2\n1 2', expected: '2 1', isHidden: false },
      { input: '1\n99', expected: '99', isHidden: true },
      { input: '4\n-1 0 1 2', expected: '2 1 0 -1', isHidden: true },
      { input: '3\n7 7 7', expected: '7 7 7', isHidden: true },
      { input: '6\n10 20 30 40 50 60', expected: '60 50 40 30 20 10', isHidden: true },
    ],
    solve: (raw) => readArray(raw).arr.reverse().join(' '),
  },
  {
    slug: 'middle-of-linked-list',
    title: 'Middle of the Linked List',
    difficulty: 'EASY',
    tags: ['linked-lists'],
    description:
      'Given a singly linked list of `n` node values, print the values from the middle node to the tail. If there are two middle nodes (even `n`), start from the **second** middle node.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint the second half starting from the middle node.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Advance `slow` by 1 and `fast` by 2 until `fast` reaches the end. `slow` lands exactly at index `floor(n / 2)`. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '5\n1 2 3 4 5', expected: '3 4 5', isHidden: false },
      { input: '6\n1 2 3 4 5 6', expected: '4 5 6', isHidden: false },
      { input: '1\n42', expected: '42', isHidden: true },
      { input: '2\n10 20', expected: '20', isHidden: true },
      { input: '3\n9 8 7', expected: '8 7', isHidden: true },
      { input: '4\n5 4 3 2', expected: '3 2', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      return arr.slice(Math.floor(arr.length / 2)).join(' ');
    },
  },
  {
    slug: 'palindrome-linked-list',
    title: 'Palindrome Linked List',
    difficulty: 'EASY',
    tags: ['linked-lists'],
    description:
      'Given the values of a singly linked list, determine whether the list reads the same forward and backward.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Find the middle using slow/fast pointers, reverse the second half in-place, and compare both halves node by node. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '4\n1 2 2 1', expected: 'true', isHidden: false },
      { input: '2\n1 2', expected: 'false', isHidden: false },
      { input: '1\n7', expected: 'true', isHidden: true },
      { input: '5\n1 2 3 2 1', expected: 'true', isHidden: true },
      { input: '5\n1 2 3 4 1', expected: 'false', isHidden: true },
      { input: '4\n-1 5 5 -1', expected: 'true', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let l = 0;
      let r = arr.length - 1;
      while (l < r) {
        if (arr[l] !== arr[r]) return 'false';
        l += 1;
        r -= 1;
      }
      return 'true';
    },
  },
  {
    slug: 'next-greater-element-array',
    title: 'Next Greater Element',
    difficulty: 'EASY',
    tags: ['stack-and-queue', 'arrays'],
    description:
      'For each element `nums[i]`, find the first element to its right that is strictly greater than `nums[i]`, or `-1` if none exists.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nSpace-separated next greater values.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Use a monotonic decreasing stack of indices. Whenever `nums[i]` exceeds `nums[stack.top]`, pop and record `ans[top] = nums[i]`. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '4\n2 1 2 4', expected: '4 2 4 -1', isHidden: false },
      { input: '5\n5 4 3 2 1', expected: '-1 -1 -1 -1 -1', isHidden: false },
      { input: '1\n10', expected: '-1', isHidden: true },
      { input: '4\n1 2 3 4', expected: '2 3 4 -1', isHidden: true },
      { input: '6\n4 5 2 25 7 8', expected: '5 25 25 -1 8 -1', isHidden: true },
      { input: '4\n3 3 3 4', expected: '4 4 4 -1', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      const ans = new Array<number>(arr.length).fill(-1);
      const st: number[] = [];
      for (let i = 0; i < arr.length; i += 1) {
        while (st.length && arr[st[st.length - 1]!]! < arr[i]!) {
          ans[st.pop()!] = arr[i]!;
        }
        st.push(i);
      }
      return ans.join(' ');
    },
  },
  {
    slug: 'backspace-string-compare',
    title: 'Backspace String Compare',
    difficulty: 'EASY',
    tags: ['stack-and-queue', 'strings'],
    description:
      'Given two strings where `#` represents a backspace character deleting the previous typed character, check if both produce the same final text.\n\n**Input Format**\n- Line 1: string `s`\n- Line 2: string `t`\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= |s|, |t| <= 10^5',
    editorial:
      'Build each string using a stack (pop on `#`, push otherwise), or scan backward counting pending `#` skips for O(1) space. **Time:** O(n + m), **Space:** O(1) optimal.',
    testCases: [
      { input: 'ab#c\nad#c', expected: 'true', isHidden: false },
      { input: 'a#c\nb', expected: 'false', isHidden: false },
      { input: 'ab##\nc#d#', expected: 'true', isHidden: true },
      { input: 'a##c\n#a#c', expected: 'true', isHidden: true },
      { input: '###\n#', expected: 'true', isHidden: true },
      { input: 'xy#z\nxzz#', expected: 'true', isHidden: true },
    ],
    solve: (raw) => {
      const [s = '', t = ''] = tokens(raw);
      const build = (str: string) => {
        const st: string[] = [];
        for (const ch of str) {
          if (ch === '#') st.pop();
          else st.push(ch);
        }
        return st.join('');
      };
      return build(s) === build(t) ? 'true' : 'false';
    },
  },
  {
    slug: 'assign-cookies',
    title: 'Assign Cookies',
    difficulty: 'EASY',
    tags: ['greedy', 'sorting'],
    description:
      'Each child `i` has greed factor `g[i]` and each cookie `j` has size `s[j]`. Maximize the number of satisfied children (`s[j] >= g[i]`, at most one cookie per child).\n\n**Input Format**\n- Line 1: integers `n m`\n- Line 2: `n` integers `g[i]`\n- Line 3: `m` integers `s[j]`\n\n**Output Format**\nPrint the maximum satisfied children.',
    constraints: '1 <= n, m <= 10^5',
    editorial:
      'Sort both arrays ascending. Always give the smallest cookie that satisfies the least greedy remaining child. **Time:** O(n log n + m log m), **Space:** O(1) extra.',
    testCases: [
      { input: '3 2\n1 2 3\n1 1', expected: '1', isHidden: false },
      { input: '2 3\n1 2\n1 2 3', expected: '2', isHidden: false },
      { input: '3 3\n10 9 8\n5 6 7', expected: '0', isHidden: true },
      { input: '4 4\n1 2 3 4\n4 3 2 1', expected: '4', isHidden: true },
      { input: '1 1\n5\n5', expected: '1', isHidden: true },
      { input: '5 3\n1 2 3 4 5\n2 4 10', expected: '3', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const m = t[1]!;
      const g = t.slice(2, 2 + n).sort((a, b) => a - b);
      const s = t.slice(2 + n, 2 + n + m).sort((a, b) => a - b);
      let i = 0;
      let j = 0;
      while (i < g.length && j < s.length) {
        if (s[j]! >= g[i]!) i += 1;
        j += 1;
      }
      return String(i);
    },
  },
  {
    slug: 'lemonade-change',
    title: 'Lemonade Change',
    difficulty: 'EASY',
    tags: ['greedy'],
    description:
      'Each lemonade costs `$5`. Customers pay sequentially with `$5`, `$10`, or `$20` bills. Starting with no change, determine if you can provide correct change to everyone.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` bills (`5`, `10`, or `20`)\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Track `$5` and `$10` bill counts. On `$20`, greedily return `$10 + $5` before `3 × $5` because `$5` bills are strictly more versatile. **Time:** O(n), **Space:** O(1).',
    testCases: [
      { input: '5\n5 5 5 10 20', expected: 'true', isHidden: false },
      { input: '5\n5 5 10 10 20', expected: 'false', isHidden: false },
      { input: '1\n5', expected: 'true', isHidden: true },
      { input: '1\n10', expected: 'false', isHidden: true },
      { input: '6\n5 5 5 5 20 20', expected: 'false', isHidden: true },
      { input: '6\n5 5 10 5 20 5', expected: 'true', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      let fives = 0;
      let tens = 0;
      for (const b of arr) {
        if (b === 5) fives += 1;
        else if (b === 10) {
          if (fives === 0) return 'false';
          fives -= 1;
          tens += 1;
        } else {
          if (tens > 0 && fives > 0) {
            tens -= 1;
            fives -= 1;
          } else if (fives >= 3) {
            fives -= 3;
          } else {
            return 'false';
          }
        }
      }
      return 'true';
    },
  },
  {
    slug: 'maximum-depth-of-binary-tree',
    title: 'Maximum Depth of Binary Tree',
    difficulty: 'EASY',
    tags: ['trees', 'searching'],
    description:
      'A binary tree is given in level-order array form (`null` represented by `-1`). Compute its maximum depth (number of nodes along the longest root-to-leaf path).\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers (`-1` means missing node)\n\n**Output Format**\nPrint the maximum depth.',
    constraints: '1 <= n <= 10^5',
    editorial:
      'Build the tree from level-order queue, then return `1 + max(depth(left), depth(right))` (`0` for null). **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '7\n3 9 20 -1 -1 15 7', expected: '3', isHidden: false },
      { input: '3\n1 -1 2', expected: '2', isHidden: false },
      { input: '1\n-1', expected: '0', isHidden: true },
      { input: '1\n42', expected: '1', isHidden: true },
      { input: '7\n1 2 -1 3 -1 4 -1', expected: '4', isHidden: true },
      { input: '7\n1 2 3 4 5 6 7', expected: '3', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      if (arr.length === 0 || arr[0] === -1) return '0';
      type Node = { v: number; l: Node | null; r: Node | null };
      const root: Node = { v: arr[0]!, l: null, r: null };
      const q: Node[] = [root];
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
      const depth = (node: Node | null): number =>
        node ? 1 + Math.max(depth(node.l), depth(node.r)) : 0;
      return String(depth(root));
    },
  },
  {
    slug: 'invert-binary-tree-level-order',
    title: 'Invert Binary Tree',
    difficulty: 'EASY',
    tags: ['trees'],
    description:
      'Invert a binary tree given in level-order (`-1` means null) by swapping every node’s left and right children, then print the inverted tree level-order without trailing `-1`s.\n\n**Input Format**\n- Line 1: integer `n`\n- Line 2: `n` integers\n\n**Output Format**\nSpace-separated inverted level-order values (`-1` for internal nulls).',
    constraints: '1 <= n <= 10^4',
    editorial:
      'Recursively swap `node.left` and `node.right` for every node, then perform BFS to serialize the result. **Time:** O(n), **Space:** O(n).',
    testCases: [
      { input: '7\n4 2 7 1 3 6 9', expected: '4 7 2 9 6 3 1', isHidden: false },
      { input: '3\n2 1 3', expected: '2 3 1', isHidden: false },
      { input: '1\n5', expected: '5', isHidden: true },
      { input: '3\n1 -1 2', expected: '1 2', isHidden: true },
      { input: '5\n1 2 3 -1 4', expected: '1 3 2 -1 -1 4', isHidden: true },
      { input: '1\n-1', expected: '-1', isHidden: true },
    ],
    solve: (raw) => {
      const { arr } = readArray(raw);
      if (!arr.length || arr[0] === -1) return '-1';
      type Node = { v: number; l: Node | null; r: Node | null };
      const root: Node = { v: arr[0]!, l: null, r: null };
      const q: Node[] = [root];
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
      const invert = (node: Node | null) => {
        if (!node) return;
        const tmp = node.l;
        node.l = node.r;
        node.r = tmp;
        invert(node.l);
        invert(node.r);
      };
      invert(root);
      const out: number[] = [];
      const bq: (Node | null)[] = [root];
      for (let h = 0; h < bq.length; h += 1) {
        const cur = bq[h];
        if (!cur) out.push(-1);
        else {
          out.push(cur.v);
          bq.push(cur.l, cur.r);
        }
      }
      while (out.length > 1 && out[out.length - 1] === -1) out.pop();
      return out.join(' ');
    },
  },
  {
    slug: 'find-if-path-exists-in-graph',
    title: 'Find if Path Exists in Graph',
    difficulty: 'EASY',
    tags: ['graphs', 'searching'],
    description:
      'Given an undirected graph with `n` vertices (`0..n-1`) and `m` edges, determine if a path exists between `src` and `dst`.\n\n**Input Format**\n- Line 1: integers `n m src dst`\n- Next `m` lines: integers `u v`\n\n**Output Format**\nPrint `true` or `false`.',
    constraints: '1 <= n <= 10^5\n0 <= m <= 2 * 10^5',
    editorial:
      'Run BFS/DFS from `src` (or Union-Find on all edges) and check if `dst` belongs to the same connected component. **Time:** O(n + m), **Space:** O(n + m).',
    testCases: [
      { input: '3 3 0 2\n0 1\n1 2\n2 0', expected: 'true', isHidden: false },
      { input: '6 5 0 5\n0 1\n0 2\n3 5\n5 4\n4 3', expected: 'false', isHidden: false },
      { input: '1 0 0 0', expected: 'true', isHidden: true },
      { input: '4 0 0 3', expected: 'false', isHidden: true },
      { input: '5 4 0 4\n0 1\n1 2\n2 3\n3 4', expected: 'true', isHidden: true },
      { input: '6 3 1 5\n0 1\n2 3\n4 5', expected: 'false', isHidden: true },
    ],
    solve: (raw) => {
      const t = nums(raw);
      const n = t[0]!;
      const m = t[1]!;
      const src = t[2]!;
      const dst = t[3]!;
      if (src === dst) return 'true';
      const parent = Array.from({ length: n }, (_, i) => i);
      const find = (x: number): number => {
        while (parent[x] !== x) {
          parent[x] = parent[parent[x]!]!;
          x = parent[x]!;
        }
        return x;
      };
      for (let i = 0; i < m; i += 1) {
        const u = find(t[4 + 2 * i]!);
        const v = find(t[5 + 2 * i]!);
        if (u !== v) parent[u] = v;
      }
      return find(src) === find(dst) ? 'true' : 'false';
    },
  },
];
