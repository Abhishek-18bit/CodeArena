import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Language, Verdict } from '@codearena/shared-types';

export interface ExecutionRequest {
  language: Language;
  sourceCode: string;
  stdin?: string;
  expectedOutput?: string;
  cpuTimeLimitSec: number;
  memoryLimitKb: number;
}

export interface ExecutionResult {
  verdict: Verdict;
  stdout: string | null;
  stderr: string | null;
  compileOutput: string | null;
  executionTimeMs: number | null;
  memoryKb: number | null;
}

export interface CodeExecutionAdapter {
  execute(request: ExecutionRequest): Promise<ExecutionResult>;
}

const JUDGE0_LANGUAGE_IDS: Record<Language, number> = {
  [Language.CPP]: 54,
  [Language.JAVA]: 62,
  [Language.PYTHON]: 71,
  [Language.JAVASCRIPT]: 63,
  [Language.GO]: 60,
  [Language.RUST]: 73,
  [Language.TYPESCRIPT]: 74,
  [Language.SQL]: 82,
};

interface Judge0SubmissionResponse {
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  time: string | null;
  memory: number | null;
  status: {
    id: number;
    description: string;
  };
}

function mapJudge0Status(statusId: number): Verdict {
  switch (statusId) {
    case 3:
      return Verdict.ACCEPTED;
    case 4:
      return Verdict.WRONG_ANSWER;
    case 5:
      return Verdict.TIME_LIMIT_EXCEEDED;
    case 6:
      return Verdict.COMPILATION_ERROR;
    case 7:
    case 8:
    case 9:
    case 10:
    case 11:
    case 12:
      return Verdict.RUNTIME_ERROR;
    case 13:
      return Verdict.INTERNAL_ERROR;
    default:
      return Verdict.INTERNAL_ERROR;
  }
}

export class Judge0HttpAdapter implements CodeExecutionAdapter {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey?: string,
  ) {}

  async execute(req: ExecutionRequest): Promise<ExecutionResult> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.apiKey) {
      headers['X-RapidAPI-Key'] = this.apiKey;
    }

    const response = await fetch(
      `${this.baseUrl.replace(/\/$/, '')}/submissions?base64_encoded=false&wait=true`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          language_id: JUDGE0_LANGUAGE_IDS[req.language],
          source_code: req.sourceCode,
          stdin: req.stdin ?? '',
          expected_output: req.expectedOutput,
          cpu_time_limit: req.cpuTimeLimitSec,
          memory_limit: req.memoryLimitKb,
        }),
      },
    );

    if (!response.ok) {
      throw new Error(`Judge0 request failed with HTTP ${response.status}`);
    }

    const data = (await response.json()) as Judge0SubmissionResponse;
    const executionTimeMs = data.time ? Math.round(Number(data.time) * 1000) : null;

    return {
      verdict: mapJudge0Status(data.status.id),
      stdout: data.stdout,
      stderr: data.stderr,
      compileOutput: data.compile_output,
      executionTimeMs,
      memoryKb: data.memory,
    };
  }
}

function runProcess(
  command: string,
  args: string[],
  cwd: string,
  stdin: string,
  timeoutMs: number,
): Promise<{
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  elapsedMs: number;
}> {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const child = spawn(command, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        code,
        stdout,
        stderr,
        timedOut,
        elapsedMs: Date.now() - startedAt,
      });
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

export class LocalSandboxAdapter implements CodeExecutionAdapter {
  async execute(req: ExecutionRequest): Promise<ExecutionResult> {
    const workDir = path.join(os.tmpdir(), `codearena-exec-${randomUUID()}`);
    await fs.mkdir(workDir, { recursive: true });
    const timeoutMs = Math.max(1000, req.cpuTimeLimitSec * 1000);

    try {
      let runCmd = '';
      let runArgs: string[] = [];

      if (req.language === Language.CPP) {
        const srcFile = path.join(workDir, 'main.cpp');
        const outFile = path.join(workDir, process.platform === 'win32' ? 'main.exe' : 'main');
        await fs.writeFile(srcFile, req.sourceCode, 'utf8');

        const compile = await runProcess('g++', ['-O2', '-std=c++17', srcFile, '-o', outFile], workDir, '', 15_000);
        if (compile.code !== 0) {
          return {
            verdict: Verdict.COMPILATION_ERROR,
            stdout: null,
            stderr: null,
            compileOutput: compile.stderr || 'Compilation failed',
            executionTimeMs: compile.elapsedMs,
            memoryKb: null,
          };
        }
        runCmd = outFile;
      } else if (req.language === Language.JAVA) {
        const srcFile = path.join(workDir, 'Main.java');
        await fs.writeFile(srcFile, req.sourceCode, 'utf8');

        const compile = await runProcess('javac', [srcFile], workDir, '', 15_000);
        if (compile.code !== 0) {
          return {
            verdict: Verdict.COMPILATION_ERROR,
            stdout: null,
            stderr: null,
            compileOutput: compile.stderr || 'Compilation failed',
            executionTimeMs: compile.elapsedMs,
            memoryKb: null,
          };
        }
        runCmd = 'java';
        runArgs = ['Main'];
      } else if (req.language === Language.PYTHON) {
        const srcFile = path.join(workDir, 'main.py');
        await fs.writeFile(srcFile, req.sourceCode, 'utf8');
        runCmd = 'python';
        runArgs = [srcFile];
      } else if (req.language === Language.SQL) {
        const runnerFile = path.join(workDir, 'sql_runner.py');
        const setupFile = path.join(workDir, 'setup.sql');
        const queryFile = path.join(workDir, 'query.sql');
        await fs.writeFile(setupFile, req.stdin ?? '', 'utf8');
        await fs.writeFile(queryFile, req.sourceCode, 'utf8');
        await fs.writeFile(
          runnerFile,
          [
            'import sqlite3, sys',
            'setup = open(sys.argv[1], "r", encoding="utf-8").read()',
            'query = open(sys.argv[2], "r", encoding="utf-8").read()',
            'conn = sqlite3.connect(":memory:")',
            'if setup.strip(): conn.executescript(setup)',
            'cur = conn.cursor()',
            'cur.execute(query)',
            'rows = cur.fetchall()',
            'for r in rows:',
            '    print(" | ".join("NULL" if v is None else str(v) for v in r))',
          ].join('\n'),
          'utf8',
        );
        runCmd = 'python';
        runArgs = [runnerFile, setupFile, queryFile];
      } else {
        const srcFile = path.join(workDir, 'main.js');
        await fs.writeFile(srcFile, req.sourceCode, 'utf8');
        runCmd = 'node';
        runArgs = [srcFile];
      }

      const exec = await runProcess(runCmd, runArgs, workDir, req.stdin ?? '', timeoutMs);

      if (exec.timedOut) {
        return {
          verdict: Verdict.TIME_LIMIT_EXCEEDED,
          stdout: exec.stdout || null,
          stderr: exec.stderr || null,
          compileOutput: null,
          executionTimeMs: timeoutMs,
          memoryKb: null,
        };
      }

      if (exec.code !== 0) {
        return {
          verdict: Verdict.RUNTIME_ERROR,
          stdout: exec.stdout || null,
          stderr: exec.stderr || `Process exited with code ${exec.code}`,
          compileOutput: null,
          executionTimeMs: exec.elapsedMs,
          memoryKb: null,
        };
      }

      if (req.expectedOutput !== undefined) {
        const actual = exec.stdout.trim().replace(/\r\n/g, '\n');
        const expected = req.expectedOutput.trim().replace(/\r\n/g, '\n');
        return {
          verdict: actual === expected ? Verdict.ACCEPTED : Verdict.WRONG_ANSWER,
          stdout: exec.stdout,
          stderr: exec.stderr || null,
          compileOutput: null,
          executionTimeMs: exec.elapsedMs,
          memoryKb: null,
        };
      }

      return {
        verdict: Verdict.ACCEPTED,
        stdout: exec.stdout,
        stderr: exec.stderr || null,
        compileOutput: null,
        executionTimeMs: exec.elapsedMs,
        memoryKb: null,
      };
    } finally {
      await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

export class FallbackExecutionAdapter implements CodeExecutionAdapter {
  private readonly judge0: Judge0HttpAdapter;
  private readonly local = new LocalSandboxAdapter();

  constructor(baseUrl: string, apiKey?: string) {
    this.judge0 = new Judge0HttpAdapter(baseUrl, apiKey);
  }

  async execute(req: ExecutionRequest): Promise<ExecutionResult> {
    if (process.env.NODE_ENV === 'production') {
      return this.judge0.execute(req);
    }

    const baseUrl = process.env.JUDGE0_BASE_URL || 'http://localhost:2358';
    const hasCustomJudge0 =
      Boolean(process.env.JUDGE0_API_KEY) || !baseUrl.includes('localhost:2358');

    if (!hasCustomJudge0) {
      return this.local.execute(req);
    }

    try {
      return await this.judge0.execute(req);
    } catch {
      return this.local.execute(req);
    }
  }
}
