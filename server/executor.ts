import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  DiagnosticError,
  ExecutionResponse,
  SupportedLanguage,
  TestCase,
  TestCaseResult,
} from '../shared/types.ts';

const MAX_OUTPUT_BYTES = 64 * 1024;
const COMPILE_TIMEOUT_MS = 8000;
const RUN_TIMEOUT_MS = 3000;

const JUDGE0_LANGUAGE_IDS: Record<SupportedLanguage, number> = {
  c: 50, // C (GCC 9.2.0)
  cpp: 54, // C++ (GCC 9.2.0)
  java: 62, // Java (OpenJDK 13.0.1)
  python: 71, // Python (3.8.1)
  javascript: 63, // JavaScript (Node.js 12.14.0)
};

function getRelevantLine(sourceCode: string, lineNum?: number): string | undefined {
  if (!lineNum || lineNum < 1) return undefined;
  const lines = sourceCode.split('\n');
  return lines[lineNum - 1]?.trimEnd();
}

function explainCompilationMessage(rawMsg: string): {
  errorType: string;
  explanation: string;
  suggestedFix: string;
} {
  const lower = rawMsg.toLowerCase().replace(/[‘’]/g, "'");
  if (lower.includes("expected ';'") || lower.includes("expected ',' or ';'")) {
    return {
      errorType: 'Missing Semicolon',
      explanation: 'A statement or variable declaration is missing its terminating semicolon (;).',
      suggestedFix: 'Add a semicolon ";" at the end of the highlighted statement or the line immediately above it.',
    };
  }
  if (lower.includes('undeclared') || lower.includes('was not declared in this scope') || lower.includes('cannot find symbol')) {
    return {
      errorType: 'Undeclared Identifier',
      explanation: 'The compiler encountered a variable, function, or symbol name that has not been declared yet.',
      suggestedFix: 'Declare the variable with its type before use, check spelling/casing, or include the required header/import.',
    };
  }
  if (lower.includes('implicit declaration of function')) {
    return {
      errorType: 'Missing Header / Prototype',
      explanation: 'A library or user function was called before its declaration or header file was included.',
      suggestedFix: 'Add the matching #include header (such as <stdio.h>, <stdlib.h>, or <string.h>) or declare a function prototype above main().',
    };
  }
  if (lower.includes('no such file or directory')) {
    return {
      errorType: 'Missing Header File',
      explanation: 'The preprocessor could not locate the specified #include header file.',
      suggestedFix: 'Verify the header filename spelling and use angle brackets <...> for standard headers.',
    };
  }
  if (lower.includes("expected '}'") || lower.includes('expected declaration or statement at end of input') || lower.includes('reached end of file while parsing')) {
    return {
      errorType: 'Missing Closing Bracket',
      explanation: 'A code block opened with "{" was never closed with a matching "}".',
      suggestedFix: 'Check braces across functions, loops, and conditionals and add the missing "}" brace.',
    };
  }
  if (lower.includes('incompatible') || lower.includes('invalid conversion') || lower.includes('type mismatch')) {
    return {
      errorType: 'Type Mismatch',
      explanation: 'The expression type does not match the expected variable, pointer, or return type.',
      suggestedFix: 'Ensure variable types, pointer levels, and function return types match on both sides of the operation.',
    };
  }
  if (lower.includes('syntaxerror') || lower.includes('unexpected token')) {
    return {
      errorType: 'Syntax Error',
      explanation: 'The parser encountered invalid language syntax on the indicated line.',
      suggestedFix: 'Check parentheses, colons, quotes, indentation, and keyword spelling near the highlighted column.',
    };
  }
  if (lower.includes('indentationerror')) {
    return {
      errorType: 'Indentation Error',
      explanation: 'Python requires consistent indentation (spaces or tabs) for every block under def, if, for, or while.',
      suggestedFix: 'Align lines inside the same block to consistent 4-space indentation.',
    };
  }
  return {
    errorType: 'Compilation Error',
    explanation: 'The compiler rejected the program due to a syntax or static-type rule violation.',
    suggestedFix: 'Inspect the compiler message and line number above to correct the declaration or syntax.',
  };
}

export function parseCompilerDiagnostics(
  stderr: string,
  sourceCode: string,
  language: SupportedLanguage
): DiagnosticError[] {
  if (!stderr.trim()) return [];
  const diagnostics: DiagnosticError[] = [];
  const lines = stderr.split('\n');

  if (language === 'c' || language === 'cpp') {
    const regex = /^(?:.*\/)?([^:\n]+):(\d+):(\d+):\s*(fatal error|error):\s*(.+)$/;
    for (const line of lines) {
      const m = line.match(regex);
      if (m) {
        const lineNum = parseInt(m[2], 10);
        const colNum = parseInt(m[3], 10);
        const rawMessage = m[5].trim();
        const details = explainCompilationMessage(rawMessage);
        diagnostics.push({
          category: 'Compilation Error',
          errorType: details.errorType,
          rawMessage,
          file: m[1],
          line: lineNum,
          column: colNum,
          relevantLine: getRelevantLine(sourceCode, lineNum),
          explanation: details.explanation,
          suggestedFix: details.suggestedFix,
        });
      }
    }
  } else if (language === 'java') {
    const regex = /^([^:\n]+\.java):(\d+):\s*error:\s*(.+)$/;
    for (const line of lines) {
      const m = line.match(regex);
      if (m) {
        const lineNum = parseInt(m[2], 10);
        const rawMessage = m[3].trim();
        const details = explainCompilationMessage(rawMessage);
        diagnostics.push({
          category: 'Compilation Error',
          errorType: details.errorType,
          rawMessage,
          file: m[1],
          line: lineNum,
          relevantLine: getRelevantLine(sourceCode, lineNum),
          explanation: details.explanation,
          suggestedFix: details.suggestedFix,
        });
      }
    }
  } else if (language === 'python') {
    const lineMatch = stderr.match(/File ".*?", line (\d+)/);
    const errMatch = stderr.match(/(SyntaxError|IndentationError|TabError):\s*(.+)/);
    if (errMatch) {
      const lineNum = lineMatch ? parseInt(lineMatch[1], 10) : undefined;
      const details = explainCompilationMessage(`${errMatch[1]}: ${errMatch[2]}`);
      diagnostics.push({
        category: 'Compilation Error',
        errorType: errMatch[1],
        rawMessage: `${errMatch[1]}: ${errMatch[2]}`,
        file: 'main.py',
        line: lineNum,
        relevantLine: getRelevantLine(sourceCode, lineNum),
        explanation: details.explanation,
        suggestedFix: details.suggestedFix,
      });
    }
  } else if (language === 'javascript') {
    const lineMatch = stderr.match(/main\.js:(\d+)/);
    const errMatch = stderr.match(/(SyntaxError):\s*(.+)/);
    if (errMatch) {
      const lineNum = lineMatch ? parseInt(lineMatch[1], 10) : undefined;
      const details = explainCompilationMessage(`${errMatch[1]}: ${errMatch[2]}`);
      diagnostics.push({
        category: 'Compilation Error',
        errorType: errMatch[1],
        rawMessage: `${errMatch[1]}: ${errMatch[2]}`,
        file: 'main.js',
        line: lineNum,
        relevantLine: getRelevantLine(sourceCode, lineNum),
        explanation: details.explanation,
        suggestedFix: details.suggestedFix,
      });
    }
  }

  if (diagnostics.length === 0) {
    const fallback = explainCompilationMessage(stderr);
    diagnostics.push({
      category: 'Compilation Error',
      errorType: fallback.errorType,
      rawMessage: stderr.trim().slice(0, 600),
      explanation: fallback.explanation,
      suggestedFix: fallback.suggestedFix,
    });
  }
  return diagnostics;
}

export function parseRuntimeDiagnostic(
  stderr: string,
  signal: NodeJS.Signals | null,
  exitCode: number | null,
  sourceCode: string,
  language: SupportedLanguage
): DiagnosticError {
  const combined = `${stderr}\n${signal ?? ''}`.toLowerCase();

  let lineNum: number | undefined;
  if (language === 'python') {
    const matches = [...stderr.matchAll(/File ".*?", line (\d+)/g)];
    if (matches.length > 0) lineNum = parseInt(matches[matches.length - 1][1], 10);
  } else if (language === 'javascript') {
    const m = stderr.match(/main\.js:(\d+)(?::(\d+))?/);
    if (m) lineNum = parseInt(m[1], 10);
  }

  if (signal === 'SIGFPE' || combined.includes('zerodivisionerror') || combined.includes('arithmeticexception')) {
    return {
      category: 'Runtime Error',
      errorType: 'Division by Zero / Arithmetic Fault',
      rawMessage: stderr.trim() || `Process terminated with ${signal || `exit code ${exitCode}`}`,
      line: lineNum,
      relevantLine: getRelevantLine(sourceCode, lineNum),
      explanation: 'The program attempted an integer division or modulo operation with a divisor of 0.',
      suggestedFix: 'Guard denominators with `if (divisor != 0)` before dividing.',
    };
  }
  if (signal === 'SIGSEGV' || combined.includes('segmentation fault')) {
    return {
      category: 'Runtime Error',
      errorType: 'Segmentation Fault (SIGSEGV)',
      rawMessage: stderr.trim() || 'Process terminated with SIGSEGV (invalid memory access)',
      explanation:
        'The program accessed invalid or unallocated memory—commonly caused by dereferencing a NULL/uninitialized pointer or writing past array bounds.',
      suggestedFix:
        'Verify array indices stay within [0, size - 1], check pointers against NULL before dereferencing, and verify scanf("%d", &var) uses &.',
    };
  }
  if (combined.includes('indexerror') || combined.includes('arrayindexoutofboundsexception') || combined.includes('out of range')) {
    return {
      category: 'Runtime Error',
      errorType: 'Array Index Out of Bounds',
      rawMessage: stderr.trim(),
      line: lineNum,
      relevantLine: getRelevantLine(sourceCode, lineNum),
      explanation: 'Your code accessed an index smaller than 0 or >= container length.',
      suggestedFix: 'Check loop bounds (use `< n` instead of `<= n`) and verify container is non-empty before indexing.',
    };
  }
  if (combined.includes('recursionerror') || combined.includes('maximum call stack') || combined.includes('stackoverflowerror')) {
    return {
      category: 'Runtime Error',
      errorType: 'Stack Overflow / Infinite Recursion',
      rawMessage: stderr.trim(),
      line: lineNum,
      relevantLine: getRelevantLine(sourceCode, lineNum),
      explanation: 'Recursive calls exceeded the call stack limit without reaching a base case.',
      suggestedFix: 'Ensure every recursive path shrinks the input and hits a terminating base case.',
    };
  }
  if (combined.includes('nullpointerexception') || combined.includes('cannot read properties of null') || combined.includes('attributeerror')) {
    return {
      category: 'Runtime Error',
      errorType: 'Null / Undefined Reference',
      rawMessage: stderr.trim(),
      line: lineNum,
      relevantLine: getRelevantLine(sourceCode, lineNum),
      explanation: 'A member or method was accessed on a null/None/undefined reference.',
      suggestedFix: 'Check that the object or node is non-null before accessing its properties.',
    };
  }

  return {
    category: 'Runtime Error',
    errorType: signal ? `Runtime Signal (${signal})` : `Runtime Exception (Exit ${exitCode ?? 1})`,
    rawMessage: stderr.trim() || `Process exited abnormally with code ${exitCode ?? 'unknown'}${signal ? ` (${signal})` : ''}.`,
    line: lineNum,
    relevantLine: getRelevantLine(sourceCode, lineNum),
    explanation: 'The program compiled/started but terminated abnormally during execution.',
    suggestedFix: 'Inspect the runtime message above, check edge-case inputs (empty, 0, negative), and validate bounds.',
  };
}

function runProcess(
  command: string,
  args: string[],
  cwd: string,
  stdinText: string,
  timeoutMs: number
): Promise<{
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  timedOut: boolean;
  outputExceeded: boolean;
  elapsedMs: number;
}> {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const child = spawn(command, args, {
      cwd,
      shell: false,
      env: { PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'C.UTF-8' },
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let outputExceeded = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length + chunk.length > MAX_OUTPUT_BYTES) {
        outputExceeded = true;
        stdout += chunk.toString('utf8', 0, Math.max(0, MAX_OUTPUT_BYTES - stdout.length));
        child.kill('SIGKILL');
      } else {
        stdout += chunk.toString('utf8');
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length + chunk.length <= MAX_OUTPUT_BYTES) {
        stderr += chunk.toString('utf8');
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code, signal) => {
      clearTimeout(timer);
      resolve({
        stdout,
        stderr,
        exitCode: code,
        signal,
        timedOut,
        outputExceeded,
        elapsedMs: Math.max(1, Math.round(performance.now() - start)),
      });
    });

    if (stdinText) {
      child.stdin.write(stdinText);
    }
    child.stdin.end();
  });
}

async function runViaJudge0(
  language: SupportedLanguage,
  code: string,
  stdin: string
): Promise<ExecutionResponse> {
  const baseUrl = process.env.JUDGE0_API_URL!.trim().replace(/\/+$/, '');
  const apiKey = process.env.JUDGE0_API_KEY?.trim();

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(baseUrl);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      throw new Error('Invalid protocol');
    }
  } catch {
    return {
      ok: false,
      provider: 'unavailable',
      status: 'Service Unavailable',
      stdout: '',
      stderr: 'Configured JUDGE0_API_URL is invalid.',
      executionTimeMs: 0,
      diagnostics: [
        {
          category: 'Service Unavailable',
          errorType: 'Execution Configuration Error',
          rawMessage: 'JUDGE0_API_URL must be a valid http/https URL.',
          explanation: 'The external execution endpoint URL could not be parsed.',
          suggestedFix: 'Verify JUDGE0_API_URL in your server environment settings.',
        },
      ],
    };
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) {
    headers['X-RapidAPI-Key'] = apiKey;
    headers['X-Auth-Token'] = apiKey;
    headers['X-RapidAPI-Host'] = parsedUrl.host;
  }

  try {
    const submitRes = await fetch(`${baseUrl}/submissions?base64_encoded=true&wait=true`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        language_id: JUDGE0_LANGUAGE_IDS[language],
        source_code: Buffer.from(code, 'utf8').toString('base64'),
        stdin: Buffer.from(stdin, 'utf8').toString('base64'),
        cpu_time_limit: 3,
        memory_limit: 128000,
      }),
    });

    if (!submitRes.ok) {
      throw new Error(`Judge0 HTTP ${submitRes.status}`);
    }

    let data = (await submitRes.json()) as {
      token?: string;
      status?: { id: number; description: string };
      stdout?: string | null;
      stderr?: string | null;
      compile_output?: string | null;
      message?: string | null;
      time?: string | null;
      memory?: number | null;
    };

    // Poll if still in queue/processing
    let polls = 0;
    while (data.token && data.status && data.status.id <= 2 && polls < 10) {
      await new Promise((r) => setTimeout(r, 500));
      const pollRes = await fetch(`${baseUrl}/submissions/${data.token}?base64_encoded=true`, { headers });
      if (!pollRes.ok) break;
      data = (await pollRes.json()) as typeof data;
      polls++;
    }

    const decode = (v?: string | null) => (v ? Buffer.from(v, 'base64').toString('utf8') : '');
    const stdout = decode(data.stdout);
    const stderr = decode(data.stderr);
    const compileOutput = decode(data.compile_output);
    const statusId = data.status?.id ?? 3;
    const executionTimeMs = Math.round((parseFloat(data.time || '0') || 0.01) * 1000);
    const memoryKb = data.memory ?? undefined;

    if (statusId === 6) {
      const diagnostics = parseCompilerDiagnostics(compileOutput || stderr, code, language);
      return {
        ok: false,
        provider: 'judge0',
        status: 'Compilation Error',
        stdout,
        stderr: compileOutput || stderr,
        executionTimeMs,
        memoryKb,
        diagnostics,
      };
    }

    if (statusId === 5) {
      return {
        ok: false,
        provider: 'judge0',
        status: 'Time Limit Exceeded',
        stdout,
        stderr: 'Execution exceeded the CPU time limit (3.0s).',
        executionTimeMs,
        memoryKb,
        diagnostics: [
          {
            category: 'Timeout',
            errorType: 'Time Limit Exceeded',
            rawMessage: data.status?.description || 'Time Limit Exceeded',
            explanation: 'Your program did not finish within the allowed execution time.',
            suggestedFix: 'Check for infinite loops or optimize O(n^2) loops to O(n log n) or O(n).',
          },
        ],
      };
    }

    if (statusId >= 7) {
      const diag = parseRuntimeDiagnostic(
        stderr || decode(data.message) || data.status?.description || 'Runtime error',
        null,
        1,
        code,
        language
      );
      return {
        ok: false,
        provider: 'judge0',
        status: 'Runtime Error',
        stdout,
        stderr: stderr || data.status?.description || 'Runtime error',
        executionTimeMs,
        memoryKb,
        diagnostics: [diag],
      };
    }

    return {
      ok: true,
      provider: 'judge0',
      status: 'Accepted',
      stdout,
      stderr,
      executionTimeMs,
      memoryKb,
      diagnostics: [],
    };
  } catch (err) {
    return {
      ok: false,
      provider: 'unavailable',
      status: 'Service Unavailable',
      stdout: '',
      stderr: `Code execution provider is temporarily unavailable (${(err as Error).message}).`,
      executionTimeMs: 0,
      diagnostics: [
        {
          category: 'Service Unavailable',
          errorType: 'Execution Service Unavailable',
          rawMessage: (err as Error).message,
          explanation: 'Could not reach the Judge0 execution sandbox.',
          suggestedFix: 'Please try again in a moment or verify JUDGE0_API_URL connectivity.',
        },
      ],
    };
  }
}

interface PreparedSandbox {
  tmpDir: string;
  runCmd: string;
  runArgs: string[];
  cleanup: () => void;
}

async function prepareSandbox(
  language: SupportedLanguage,
  code: string
): Promise<{ prepared?: PreparedSandbox; errorResponse?: ExecutionResponse }> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'learnora-sb-'));
  const cleanup = () => {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup error
    }
  };

  try {
    if (language === 'c') {
      const srcPath = path.join(tmpDir, 'main.c');
      const binPath = path.join(tmpDir, 'main');
      fs.writeFileSync(srcPath, code, 'utf8');
      const comp = await runProcess('gcc', ['-Wall', '-std=c11', srcPath, '-o', binPath, '-lm'], tmpDir, '', COMPILE_TIMEOUT_MS);
      if (comp.timedOut) {
        cleanup();
        return {
          errorResponse: {
            ok: false,
            provider: 'sandbox',
            status: 'Compilation Error',
            stdout: '',
            stderr: 'Compilation timed out.',
            executionTimeMs: comp.elapsedMs,
            diagnostics: [
              {
                category: 'Timeout',
                errorType: 'Compilation Timeout',
                rawMessage: 'gcc timed out during compilation.',
                explanation: 'Compilation took longer than the allowed 8 seconds.',
                suggestedFix: 'Simplify macros/templates or avoid massive static array initializers.',
              },
            ],
          },
        };
      }
      if (comp.exitCode !== 0) {
        const diagnostics = parseCompilerDiagnostics(comp.stderr, code, 'c');
        cleanup();
        return {
          errorResponse: {
            ok: false,
            provider: 'sandbox',
            status: 'Compilation Error',
            stdout: '',
            stderr: comp.stderr,
            executionTimeMs: comp.elapsedMs,
            diagnostics,
          },
        };
      }
      return { prepared: { tmpDir, runCmd: binPath, runArgs: [], cleanup } };
    }

    if (language === 'cpp') {
      const srcPath = path.join(tmpDir, 'main.cpp');
      const binPath = path.join(tmpDir, 'main');
      fs.writeFileSync(srcPath, code, 'utf8');
      const comp = await runProcess('g++', ['-Wall', '-std=c++17', srcPath, '-o', binPath], tmpDir, '', COMPILE_TIMEOUT_MS);
      if (comp.exitCode !== 0 || comp.timedOut) {
        const diagnostics = parseCompilerDiagnostics(comp.stderr || 'Compilation failed', code, 'cpp');
        cleanup();
        return {
          errorResponse: {
            ok: false,
            provider: 'sandbox',
            status: 'Compilation Error',
            stdout: '',
            stderr: comp.stderr,
            executionTimeMs: comp.elapsedMs,
            diagnostics,
          },
        };
      }
      return { prepared: { tmpDir, runCmd: binPath, runArgs: [], cleanup } };
    }

    if (language === 'python') {
      const srcPath = path.join(tmpDir, 'main.py');
      fs.writeFileSync(srcPath, code, 'utf8');
      // Syntax pre-check via py_compile
      const check = await runProcess('python3', ['-m', 'py_compile', srcPath], tmpDir, '', COMPILE_TIMEOUT_MS);
      if (check.exitCode !== 0) {
        const diagnostics = parseCompilerDiagnostics(check.stderr, code, 'python');
        cleanup();
        return {
          errorResponse: {
            ok: false,
            provider: 'sandbox',
            status: 'Compilation Error',
            stdout: '',
            stderr: check.stderr,
            executionTimeMs: check.elapsedMs,
            diagnostics,
          },
        };
      }
      return { prepared: { tmpDir, runCmd: 'python3', runArgs: [srcPath], cleanup } };
    }

    if (language === 'javascript') {
      const srcPath = path.join(tmpDir, 'main.js');
      fs.writeFileSync(srcPath, code, 'utf8');
      const check = await runProcess('node', ['--check', srcPath], tmpDir, '', COMPILE_TIMEOUT_MS);
      if (check.exitCode !== 0) {
        const diagnostics = parseCompilerDiagnostics(check.stderr, code, 'javascript');
        cleanup();
        return {
          errorResponse: {
            ok: false,
            provider: 'sandbox',
            status: 'Compilation Error',
            stdout: '',
            stderr: check.stderr,
            executionTimeMs: check.elapsedMs,
            diagnostics,
          },
        };
      }
      return { prepared: { tmpDir, runCmd: 'node', runArgs: [srcPath], cleanup } };
    }

    if (language === 'java') {
      const srcPath = path.join(tmpDir, 'Main.java');
      fs.writeFileSync(srcPath, code, 'utf8');
      try {
        const comp = await runProcess('javac', [srcPath], tmpDir, '', COMPILE_TIMEOUT_MS);
        if (comp.exitCode !== 0) {
          const diagnostics = parseCompilerDiagnostics(comp.stderr, code, 'java');
          cleanup();
          return {
            errorResponse: {
              ok: false,
              provider: 'sandbox',
              status: 'Compilation Error',
              stdout: '',
              stderr: comp.stderr,
              executionTimeMs: comp.elapsedMs,
              diagnostics,
            },
          };
        }
        return { prepared: { tmpDir, runCmd: 'java', runArgs: ['-cp', tmpDir, 'Main'], cleanup } };
      } catch {
        cleanup();
        return {
          errorResponse: {
            ok: false,
            provider: 'unavailable',
            status: 'Service Unavailable',
            stdout: '',
            stderr: 'Java execution requires Judge0 API configuration (JUDGE0_API_URL) or a local JDK installation. C, C++, Python, and JavaScript are active now.',
            executionTimeMs: 0,
            diagnostics: [
              {
                category: 'Service Unavailable',
                errorType: 'Java Runtime Unavailable',
                rawMessage: 'javac binary is not installed in this container and JUDGE0_API_URL is unset.',
                explanation: 'Java compilation/execution requires either Judge0 or OpenJDK on the server.',
                suggestedFix: 'Switch language to C, C++, Python, or JavaScript, or configure JUDGE0_API_URL in Secrets.',
              },
            ],
          },
        };
      }
    }

    cleanup();
    return {
      errorResponse: {
        ok: false,
        provider: 'unavailable',
        status: 'Service Unavailable',
        stdout: '',
        stderr: `Unsupported language: ${language}`,
        executionTimeMs: 0,
        diagnostics: [],
      },
    };
  } catch (err) {
    cleanup();
    return {
      errorResponse: {
        ok: false,
        provider: 'unavailable',
        status: 'Service Unavailable',
        stdout: '',
        stderr: `Execution sandbox error: ${(err as Error).message}`,
        executionTimeMs: 0,
        diagnostics: [
          {
            category: 'Service Unavailable',
            errorType: 'Execution Service Unavailable',
            rawMessage: (err as Error).message,
            explanation: 'The isolated execution environment failed to initialize.',
            suggestedFix: 'Retry execution or check server runtime availability.',
          },
        ],
      },
    };
  }
}

async function runPreparedOnce(
  prepared: PreparedSandbox,
  stdin: string,
  code: string,
  language: SupportedLanguage
): Promise<ExecutionResponse> {
  const res = await runProcess(prepared.runCmd, prepared.runArgs, prepared.tmpDir, stdin, RUN_TIMEOUT_MS);

  if (res.timedOut) {
    return {
      ok: false,
      provider: 'sandbox',
      status: 'Time Limit Exceeded',
      stdout: res.stdout,
      stderr: 'Execution exceeded the 3.0s time limit.',
      executionTimeMs: res.elapsedMs,
      diagnostics: [
        {
          category: 'Timeout',
          errorType: 'Execution Timeout',
          rawMessage: 'Process exceeded 3000ms wall time limit and was terminated.',
          explanation: 'Your program ran longer than 3 seconds—often caused by an infinite loop or blocking input wait.',
          suggestedFix: 'Verify loop termination conditions and ensure input reads match the expected test format.',
        },
      ],
    };
  }

  if (res.outputExceeded) {
    return {
      ok: false,
      provider: 'sandbox',
      status: 'Runtime Error',
      stdout: res.stdout,
      stderr: 'Output limit exceeded (64 KB maximum).',
      executionTimeMs: res.elapsedMs,
      diagnostics: [
        {
          category: 'Output Limit Exceeded',
          errorType: 'Output Limit Exceeded',
          rawMessage: 'Program printed more than 64 KB to stdout.',
          explanation: 'Excessive printing—typically caused by a print statement inside an infinite loop.',
          suggestedFix: 'Remove debug prints inside tight loops and check loop termination.',
        },
      ],
    };
  }

  if (res.exitCode !== 0 || res.signal) {
    const diag = parseRuntimeDiagnostic(res.stderr, res.signal, res.exitCode, code, language);
    return {
      ok: false,
      provider: 'sandbox',
      status: 'Runtime Error',
      stdout: res.stdout,
      stderr: res.stderr || diag.rawMessage,
      executionTimeMs: res.elapsedMs,
      diagnostics: [diag],
    };
  }

  return {
    ok: true,
    provider: 'sandbox',
    status: 'Accepted',
    stdout: res.stdout,
    stderr: res.stderr,
    executionTimeMs: res.elapsedMs,
    diagnostics: [],
  };
}

export async function executeCustomCode(
  language: SupportedLanguage,
  code: string,
  stdin: string
): Promise<ExecutionResponse> {
  if (process.env.JUDGE0_API_URL?.trim()) {
    return await runViaJudge0(language, code, stdin);
  }
  const { prepared, errorResponse } = await prepareSandbox(language, code);
  if (errorResponse || !prepared) {
    return errorResponse!;
  }
  try {
    return await runPreparedOnce(prepared, stdin, code, language);
  } finally {
    prepared.cleanup();
  }
}

function normalizeOutput(s: string): string {
  return s
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+$/g, ''))
    .join('\n')
    .trim();
}

export async function evaluateProblemTestCases(
  language: SupportedLanguage,
  code: string,
  testCases: TestCase[],
  includeHiddenOutputs: boolean
): Promise<ExecutionResponse> {
  const useJudge0 = Boolean(process.env.JUDGE0_API_URL?.trim());
  const results: TestCaseResult[] = [];
  let totalMs = 0;
  let maxMemoryKb: number | undefined;

  if (useJudge0) {
    for (let idx = 0; idx < testCases.length; idx++) {
      const tc = testCases[idx];
      const exec = await runViaJudge0(language, code, tc.input);
      totalMs += exec.executionTimeMs;
      if (exec.memoryKb) maxMemoryKb = Math.max(maxMemoryKb ?? 0, exec.memoryKb);

      if (exec.provider === 'unavailable' || exec.status === 'Compilation Error') {
        return {
          ...exec,
          testResults: testCases.map((t, i) => ({
            testCaseId: t.id,
            index: i + 1,
            isHidden: t.isHidden,
            status: 'Not Executed',
            executionTimeMs: 0,
          })),
          summary: { total: testCases.length, passed: 0, failed: testCases.length },
        };
      }

      const actualNorm = normalizeOutput(exec.stdout);
      const expectedNorm = normalizeOutput(tc.expectedOutput);
      const passed = exec.ok && actualNorm === expectedNorm;

      results.push({
        testCaseId: tc.id,
        index: idx + 1,
        isHidden: tc.isHidden,
        input: tc.isHidden && !includeHiddenOutputs ? undefined : tc.input,
        expectedOutput: tc.isHidden && !includeHiddenOutputs ? undefined : tc.expectedOutput,
        actualOutput: tc.isHidden && !includeHiddenOutputs ? undefined : exec.stdout.trimEnd(),
        status: !exec.ok ? 'Error' : passed ? 'Passed' : 'Failed',
        executionTimeMs: exec.executionTimeMs,
        memoryKb: exec.memoryKb,
        error:
          exec.diagnostics[0] ??
          (!passed && !tc.isHidden
            ? {
                category: 'Logical Error',
                errorType: 'Output Mismatch',
                rawMessage: `Expected "${expectedNorm}" but got "${actualNorm}"`,
                explanation: 'Your program executed without crashing, but its output did not match the expected result for this test case.',
                suggestedFix: 'Compare edge cases, loop bounds, formatting spaces/newlines, and arithmetic order.',
              }
            : undefined),
      });
    }
  } else {
    const { prepared, errorResponse } = await prepareSandbox(language, code);
    if (errorResponse || !prepared) {
      return {
        ...errorResponse!,
        testResults: testCases.map((t, i) => ({
          testCaseId: t.id,
          index: i + 1,
          isHidden: t.isHidden,
          status: 'Not Executed',
          executionTimeMs: 0,
        })),
        summary: { total: testCases.length, passed: 0, failed: testCases.length },
      };
    }

    try {
      for (let idx = 0; idx < testCases.length; idx++) {
        const tc = testCases[idx];
        const exec = await runPreparedOnce(prepared, tc.input, code, language);
        totalMs += exec.executionTimeMs;

        const actualNorm = normalizeOutput(exec.stdout);
        const expectedNorm = normalizeOutput(tc.expectedOutput);
        const passed = exec.ok && actualNorm === expectedNorm;

        results.push({
          testCaseId: tc.id,
          index: idx + 1,
          isHidden: tc.isHidden,
          input: tc.isHidden && !includeHiddenOutputs ? undefined : tc.input,
          expectedOutput: tc.isHidden && !includeHiddenOutputs ? undefined : tc.expectedOutput,
          actualOutput: tc.isHidden && !includeHiddenOutputs ? undefined : exec.stdout.trimEnd(),
          status: !exec.ok ? 'Error' : passed ? 'Passed' : 'Failed',
          executionTimeMs: exec.executionTimeMs,
          error:
            exec.diagnostics[0] ??
            (!passed
              ? {
                  category: 'Logical Error',
                  errorType: 'Output Mismatch',
                  rawMessage: tc.isHidden
                    ? 'Hidden test case output did not match expected answer.'
                    : `Expected "${expectedNorm}" but got "${actualNorm}"`,
                  explanation: tc.isHidden
                    ? 'A hidden edge-case check failed. Review boundary constraints (0, 1, negatives, large numbers).'
                    : 'Your program produced a different output than expected on this visible test case.',
                  suggestedFix: 'Trace your variables step-by-step with this input and verify output spacing/newlines.',
                }
              : undefined),
        });
      }
    } finally {
      prepared.cleanup();
    }
  }

  const passedCount = results.filter((r) => r.status === 'Passed').length;
  const failedCount = results.length - passedCount;
  const firstErrorResult = results.find((r) => r.error);
  const overallStatus =
    passedCount === results.length
      ? 'Accepted'
      : firstErrorResult?.error?.category === 'Timeout'
        ? 'Time Limit Exceeded'
        : results.some((r) => r.status === 'Error')
          ? 'Runtime Error'
          : 'Wrong Answer';

  const firstVisible = results.find((r) => !r.isHidden);

  return {
    ok: passedCount === results.length,
    provider: useJudge0 ? 'judge0' : 'sandbox',
    status: overallStatus,
    stdout: firstVisible?.actualOutput ?? '',
    stderr: firstErrorResult?.error?.rawMessage ?? '',
    executionTimeMs: totalMs,
    memoryKb: maxMemoryKb,
    diagnostics: firstErrorResult?.error ? [firstErrorResult.error] : [],
    testResults: results,
    summary: {
      total: results.length,
      passed: passedCount,
      failed: failedCount,
    },
  };
}
