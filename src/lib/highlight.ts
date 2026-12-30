/** 轻量级原创语法着色器：逐行分词，不依赖任何高亮库。 */

export type CodeTokenClass =
  | 'plain'
  | 'comment'
  | 'string'
  | 'number'
  | 'keyword'
  | 'type'
  | 'fn'
  | 'operator'
  | 'constant'
  | 'self';

export interface CodeToken {
  text: string;
  cls: CodeTokenClass;
}

type CodeLanguage = 'cpp' | 'py';

const CPP_TYPES = new Set([
  'int',
  'long',
  'short',
  'bool',
  'void',
  'char',
  'double',
  'float',
  'auto',
  'const',
  'vector',
  'string',
  'size_t',
  'Node',
]);

const CPP_KEYWORDS = new Set([
  'return',
  'for',
  'while',
  'if',
  'else',
  'break',
  'continue',
  'struct',
  'class',
  'new',
  'delete',
  'using',
  'namespace',
  'true',
  'false',
  'nullptr',
  'static',
  'public',
  'private',
  'template',
  'typename',
]);

const CPP_CONSTANTS = new Set(['true', 'false', 'nullptr', 'NULL']);

const PY_KEYWORDS = new Set([
  'def',
  'return',
  'for',
  'in',
  'while',
  'if',
  'elif',
  'else',
  'not',
  'and',
  'or',
  'break',
  'continue',
  'global',
  'class',
  'lambda',
  'pass',
  'import',
  'from',
  'as',
  'with',
  'yield',
  'is',
]);

const PY_CONSTANTS = new Set(['None', 'True', 'False']);

const CPP_LINE_RE =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(==|!=|<=|>=|\+\+|--|\+=|-=|\*=|\/=|->|&&|\|\||<<|>>|[+\-*/%=<>!&|^~?:.,;(){}[\]])/g;

const PY_LINE_RE =
  /(#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(==|!=|<=|>=|\/\/|\*\*|\+=|-=|\*=|\/=|[+\-*/%=<>!&|^~.,;:(){}[\]])/g;

function classifyWord(
  word: string,
  language: CodeLanguage,
  nextChar: string,
  previousWord: string,
): CodeTokenClass {
  if (language === 'cpp') {
    if (CPP_CONSTANTS.has(word)) return 'constant';
    if (CPP_TYPES.has(word)) return 'type';
    if (CPP_KEYWORDS.has(word)) return 'keyword';
    if (nextChar === '(') return 'fn';
    return 'plain';
  }
  if (PY_CONSTANTS.has(word)) return 'constant';
  if (word === 'self') return 'self';
  if (PY_KEYWORDS.has(word)) return 'keyword';
  if (previousWord === 'def' || previousWord === 'class') return 'fn';
  if (nextChar === '(') return 'fn';
  return 'plain';
}

export function tokenizeCodeLine(line: string, language: CodeLanguage): CodeToken[] {
  const regex = language === 'cpp' ? CPP_LINE_RE : PY_LINE_RE;
  const tokens: CodeToken[] = [];
  let cursor = 0;
  let previousWord = '';

  const pushPlain = (text: string) => {
    if (!text) return;
    const last = tokens[tokens.length - 1];
    if (last && last.cls === 'plain') last.text += text;
    else tokens.push({ text, cls: 'plain' });
  };

  for (const match of line.matchAll(regex)) {
    const index = match.index ?? 0;
    if (index > cursor) pushPlain(line.slice(cursor, index));
    const text = match[0];
    let cls: CodeTokenClass = 'plain';

    if (match[1] !== undefined) {
      cls = 'comment';
    } else if (match[2] !== undefined) {
      cls = 'string';
    } else if (match[3] !== undefined) {
      cls = 'number';
    } else if (match[4] !== undefined) {
      let lookahead = index + text.length;
      while (lookahead < line.length && line[lookahead] === ' ') lookahead += 1;
      cls = classifyWord(text, language, line[lookahead] ?? '', previousWord);
      previousWord = text;
    } else {
      cls = 'operator';
    }

    const last = tokens[tokens.length - 1];
    if (last && last.cls === cls && cls !== 'operator' && cls !== 'plain') {
      last.text += text;
    } else {
      tokens.push({ text, cls });
    }
    cursor = index + text.length;
    if (cls === 'comment' || cls === 'string') previousWord = '';
  }

  if (cursor < line.length) pushPlain(line.slice(cursor));
  return tokens;
}
