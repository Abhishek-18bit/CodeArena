import { Language } from '@codearena/shared-types';

export interface LanguageOption {
  id: Language;
  label: string;
  monacoId: string;
  starterCode: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    id: Language.CPP,
    label: 'C++',
    monacoId: 'cpp',
    starterCode: `#include <iostream>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Write your solution here
    return 0;
}
`,
  },
  {
    id: Language.JAVA,
    label: 'Java',
    monacoId: 'java',
    starterCode: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        // Write your solution here
    }
}
`,
  },
  {
    id: Language.PYTHON,
    label: 'Python',
    monacoId: 'python',
    starterCode: `import sys


def solve() -> None:
    data = sys.stdin.read().strip()
    # Write your solution here
    pass


if __name__ == "__main__":
    solve()
`,
  },
  {
    id: Language.JAVASCRIPT,
    label: 'JavaScript',
    monacoId: 'javascript',
    starterCode: `'use strict';

const fs = require('fs');
const input = fs.readFileSync(0, 'utf8').trim();

// Write your solution here
`,
  },
  {
    id: Language.TYPESCRIPT,
    label: 'TypeScript',
    monacoId: 'typescript',
    starterCode: `import * as fs from 'fs';

const input = fs.readFileSync(0, 'utf8').trim();

function solve(raw: string): void {
  // Write your solution here
  console.log(raw);
}

solve(input);
`,
  },
  {
    id: Language.GO,
    label: 'Go',
    monacoId: 'go',
    starterCode: `package main

import (
\t"bufio"
\t"fmt"
\t"os"
)

func main() {
\treader := bufio.NewReader(os.Stdin)
\t_ = reader
\tfmt.Println("Hello CodeArena")
}
`,
  },
  {
    id: Language.RUST,
    label: 'Rust',
    monacoId: 'rust',
    starterCode: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    let _ = io::stdin().read_to_string(&mut input);
    // Write your solution here
}
`,
  },
  {
    id: Language.SQL,
    label: 'SQL (SQLite)',
    monacoId: 'sql',
    starterCode: `-- Write your SQLite SELECT query below
SELECT * FROM sqlite_master WHERE type = 'table';
`,
  },
];

export function getStarterCode(language: Language): string {
  return SUPPORTED_LANGUAGES.find((item) => item.id === language)?.starterCode ?? '';
}
