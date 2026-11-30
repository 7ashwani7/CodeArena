/**
 * Generates self-contained execution harnesses around LeetCode-style solutions
 * across JavaScript, Python, C++, and Java while preserving standalone programs
 * that already define explicit stdin/main entry points.
 */

const DRIVER_HELPER_SPLIT = String.raw`
function _splitInputArgs(raw) {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const tokens = [];
  for (const line of lines) {
    if (/^[a-zA-Z_][a-zA-Z0-9_]*\s*=/.test(line)) {
      let depth = 0, inStr = false, quote = '', esc = false, start = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (esc) { esc = false; continue; }
        if (inStr) { if (ch === '\\') esc = true; else if (ch === quote) inStr = false; continue; }
        if (ch === '"' || ch === "'") { inStr = true; quote = ch; continue; }
        if (ch === '[' || ch === '{' || ch === '(') depth++;
        else if (ch === ']' || ch === '}' || ch === ')') depth = Math.max(0, depth - 1);
        else if (ch === ',' && depth === 0) {
          tokens.push(line.slice(start, i).trim().replace(/^[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*/, ''));
          start = i + 1;
        }
      }
      const tail = line.slice(start).trim().replace(/^[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*/, '');
      if (tail) tokens.push(tail);
    } else {
      tokens.push(line);
    }
  }
  return tokens;
}`;

function wrapJavaScript(code) {
  if (code.includes('readline') || code.includes('process.stdin') || code.includes('fs.readFileSync')) {
    return code;
  }

  const funcMatch = code.match(/function\s+([a-zA-Z0-9_$]+)\s*\(/);
  const fnName = funcMatch ? funcMatch[1] : null;
  if (!fnName) return code;

  return `${code}

// --- CodeArena Execution Driver ---
const fs = require('fs');
${DRIVER_HELPER_SPLIT}
try {
  const rawInput = fs.readFileSync(0, 'utf-8').trim();
  if (rawInput) {
    const lines = _splitInputArgs(rawInput);
    const parsedArgs = lines.map(l => {
      try {
        return JSON.parse(l);
      } catch (e) {
        return l;
      }
    });
    const result = ${fnName}(...parsedArgs);
    console.log(JSON.stringify(result));
  }
} catch (err) {
  console.error(err);
  process.exit(1);
}`;
}

function wrapPython(code) {
  if (code.includes('sys.stdin') || code.includes('input(')) {
    return code;
  }

  const methodMatch = code.match(/def\s+([a-zA-Z0-9_]+)\s*\(\s*self\s*[,)]/);
  const methodName = methodMatch ? methodMatch[1] : null;
  if (!methodName) return code;

  return `${code}

# --- CodeArena Execution Driver ---
import sys, json, re

def _split_input_args(raw):
    lines = [l.strip() for l in raw.splitlines() if l.strip()]
    tokens = []
    for line in lines:
        if re.match(r'^[a-zA-Z_][a-zA-Z0-9_]*\\s*=', line):
            depth, in_str, quote, esc, start = 0, False, '', False, 0
            for i, ch in enumerate(line):
                if esc:
                    esc = False
                    continue
                if in_str:
                    if ch == '\\\\':
                        esc = True
                    elif ch == quote:
                        in_str = False
                    continue
                if ch in ('"', "'"):
                    in_str, quote = True, ch
                elif ch in '[{(':
                    depth += 1
                elif ch in ']})':
                    depth = max(0, depth - 1)
                elif ch == ',' and depth == 0:
                    part = re.sub(r'^[a-zA-Z_][a-zA-Z0-9_]*\\s*=\\s*', '', line[start:i].strip())
                    if part:
                        tokens.append(part)
                    start = i + 1
            tail = re.sub(r'^[a-zA-Z_][a-zA-Z0-9_]*\\s*=\\s*', '', line[start:].strip())
            if tail:
                tokens.append(tail)
        else:
            tokens.append(line)
    return tokens

def _codearena_driver():
    raw_input = sys.stdin.read().strip()
    if not raw_input:
        return
    lines = _split_input_args(raw_input)
    args = []
    for line in lines:
        try:
            args.append(json.loads(line))
        except Exception:
            args.append(line)
    
    sol = Solution()
    res = getattr(sol, '${methodName}')(*args)
    if isinstance(res, bool):
        print('true' if res else 'false')
    else:
        print(json.dumps(res))

if __name__ == '__main__':
    _codearena_driver()`;
}

function parseMethodParameters(paramStr) {
  const trimmed = paramStr.trim();
  if (!trimmed) return [];
  const params = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '<' || ch === '(' || ch === '[') depth++;
    else if (ch === '>' || ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      params.push(trimmed.slice(start, i).trim());
      start = i + 1;
    }
  }
  params.push(trimmed.slice(start).trim());
  return params.filter(Boolean);
}

function extractSolutionMethod(code, language) {
  const solIdx = code.search(/\bclass\s+Solution\b/);
  if (solIdx === -1) return null;
  const afterClass = code.slice(solIdx);

  const signatureRegex =
    language === 'cpp'
      ? /\b(vector\s*<\s*vector\s*<[^>]+>\s*>|vector\s*<[^>]+>|long\s+long|TreeNode\s*\*|ListNode\s*\*|string|double|bool|int)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*\{/
      : /\bpublic\s+(int\[\]\[\]|int\[\]|char\[\]\[\]|List<[^>]+>|TreeNode|ListNode|String|boolean|double|long|int)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*\{/;

  const match = afterClass.match(signatureRegex);
  if (!match) return null;

  const returnType = match[1].replace(/\s+/g, ' ').trim();
  const methodName = match[2].trim();
  const rawParams = parseMethodParameters(match[3]);
  const paramTypes = rawParams.map((p) => {
    const tokens = p.replace(/&/g, '').trim().split(/\s+/);
    tokens.pop(); // drop parameter identifier
    return tokens.join(' ').replace(/\s+/g, ' ').trim();
  });

  return { returnType, methodName, paramTypes };
}

function cppParamParserExpr(typeStr, idx) {
  const norm = typeStr.replace(/\s+/g, '');
  if (norm === 'int') return `_ca_parse_int(_ca_tok(${idx}))`;
  if (norm === 'longlong') return `_ca_parse_ll(_ca_tok(${idx}))`;
  if (norm === 'double') return `_ca_parse_double(_ca_tok(${idx}))`;
  if (norm === 'bool') return `_ca_parse_bool(_ca_tok(${idx}))`;
  if (norm === 'string' || norm === 'conststring') return `_ca_parse_str(_ca_tok(${idx}))`;
  if (norm === 'vector<int>' || norm === 'constvector<int>') return `_ca_parse_vi(_ca_tok(${idx}))`;
  if (norm === 'vector<vector<int>>' || norm === 'constvector<vector<int>>') return `_ca_parse_vvi(_ca_tok(${idx}))`;
  if (norm === 'vector<vector<char>>' || norm === 'constvector<vector<char>>') return `_ca_parse_vvc(_ca_tok(${idx}))`;
  if (norm === 'vector<string>' || norm === 'constvector<string>') return `_ca_parse_vs(_ca_tok(${idx}))`;
  if (norm === 'ListNode*') return `_ca_parse_list(_ca_tok(${idx}))`;
  if (norm === 'TreeNode*') return `_ca_parse_tree(_ca_tok(${idx}))`;
  return null;
}

function cppPrintExpr(retType, varName) {
  const norm = retType.replace(/\s+/g, '');
  if (norm === 'bool') return `cout << (${varName} ? "true" : "false") << endl;`;
  if (norm === 'string') return `cout << "\\"" << ${varName} << "\\"" << endl;`;
  if (norm === 'vector<int>') return `_ca_print_vi(${varName});`;
  if (norm === 'ListNode*') return `_ca_print_list(${varName});`;
  return `cout << ${varName} << endl;`;
}

function wrapCpp(code) {
  if (/\bint\s+main\s*\(/.test(code)) {
    return code;
  }

  const sig = extractSolutionMethod(code, 'cpp');
  if (!sig) return code;

  const argExprs = sig.paramTypes.map((t, i) => cppParamParserExpr(t, i));
  if (argExprs.some((expr) => expr === null)) {
    return code;
  }

  const preambleParts = [];
  if (!code.includes('#include')) {
    preambleParts.push('#include <bits/stdc++.h>');
  }
  if (!code.includes('using namespace std')) {
    preambleParts.push('using namespace std;');
  }
  if (code.includes('ListNode') && !code.includes('struct ListNode')) {
    preambleParts.push(
      'struct ListNode { int val; ListNode *next; ListNode() : val(0), next(nullptr) {} ListNode(int x) : val(x), next(nullptr) {} ListNode(int x, ListNode *n) : val(x), next(n) {} };'
    );
  }
  if (code.includes('TreeNode') && !code.includes('struct TreeNode')) {
    preambleParts.push(
      'struct TreeNode { int val; TreeNode *left; TreeNode *right; TreeNode() : val(0), left(nullptr), right(nullptr) {} TreeNode(int x) : val(x), left(nullptr), right(nullptr) {} TreeNode(int x, TreeNode *l, TreeNode *r) : val(x), left(l), right(r) {} };'
    );
  }

  const argDecls = sig.paramTypes
    .map((t, i) => `  auto _arg${i} = ${argExprs[i]};`)
    .join('\n');
  const callArgs = sig.paramTypes.map((_, i) => `_arg${i}`).join(', ');
  const printStmt = cppPrintExpr(sig.returnType, '_res');

  const needsListHelpers = code.includes('ListNode');
  const needsTreeHelpers = code.includes('TreeNode');
  const extraCppHelpers = [
    needsListHelpers
      ? `ListNode* _ca_parse_list(const string& s) {
  vector<int> vals = _ca_parse_vi(s);
  ListNode dummy(0); ListNode* tail = &dummy;
  for (int v : vals) { tail->next = new ListNode(v); tail = tail->next; }
  return dummy.next;
}

void _ca_print_list(ListNode* head) {
  cout << "[";
  bool first = true;
  while (head) { if (!first) cout << ","; first = false; cout << head->val; head = head->next; }
  cout << "]" << endl;
}`
      : '',
    needsTreeHelpers
      ? `TreeNode* _ca_parse_tree(const string& s) {
  string inner = _ca_trim(s);
  if (inner.size() < 2) return nullptr;
  inner = inner.substr(1, inner.size() - 2);
  vector<string> parts; stringstream ss(inner); string item;
  while (getline(ss, item, ',')) parts.push_back(_ca_trim(item));
  if (parts.empty() || parts[0].empty() || parts[0] == "null") return nullptr;
  TreeNode* root = new TreeNode(stoi(parts[0]));
  queue<TreeNode*> q; q.push(root); size_t i = 1;
  while (!q.empty() && i < parts.size()) {
    TreeNode* cur = q.front(); q.pop();
    if (i < parts.size() && parts[i] != "null" && !parts[i].empty()) { cur->left = new TreeNode(stoi(parts[i])); q.push(cur->left); }
    i++;
    if (i < parts.size() && parts[i] != "null" && !parts[i].empty()) { cur->right = new TreeNode(stoi(parts[i])); q.push(cur->right); }
    i++;
  }
  return root;
}`
      : ''
  ].filter(Boolean).join('\n\n');

  return `${preambleParts.join('\n')}${preambleParts.length ? '\n\n' : ''}${code}

// --- CodeArena Execution Driver ---
namespace {
vector<string> _ca_tokens;

string _ca_trim(const string& s) {
  size_t a = s.find_first_not_of(" \\t\\r\\n");
  if (a == string::npos) return "";
  size_t b = s.find_last_not_of(" \\t\\r\\n");
  return s.substr(a, b - a + 1);
}

string _ca_strip_assign(const string& s) {
  string t = _ca_trim(s);
  size_t i = 0;
  if (i < t.size() && (isalpha((unsigned char)t[i]) || t[i] == '_')) {
    while (i < t.size() && (isalnum((unsigned char)t[i]) || t[i] == '_')) i++;
    while (i < t.size() && (t[i] == ' ' || t[i] == '\\t')) i++;
    if (i < t.size() && t[i] == '=') return _ca_trim(t.substr(i + 1));
  }
  return t;
}

void _ca_tokenize(const string& raw) {
  stringstream ss(raw);
  string line;
  while (getline(ss, line)) {
    string t = _ca_trim(line);
    if (t.empty()) continue;
    string stripped = _ca_strip_assign(t);
    if (stripped != t) {
      int depth = 0; bool inStr = false; char q = 0; bool esc = false; size_t start = 0;
      for (size_t i = 0; i < t.size(); ++i) {
        char c = t[i];
        if (esc) { esc = false; continue; }
        if (inStr) { if (c == '\\\\') esc = true; else if (c == q) inStr = false; continue; }
        if (c == '"' || c == '\\'') { inStr = true; q = c; }
        else if (c == '[' || c == '{' || c == '(') depth++;
        else if (c == ']' || c == '}' || c == ')') depth = max(0, depth - 1);
        else if (c == ',' && depth == 0) {
          string part = _ca_strip_assign(t.substr(start, i - start));
          if (!part.empty()) _ca_tokens.push_back(part);
          start = i + 1;
        }
      }
      string tail = _ca_strip_assign(t.substr(start));
      if (!tail.empty()) _ca_tokens.push_back(tail);
    } else {
      _ca_tokens.push_back(t);
    }
  }
}

string _ca_tok(size_t idx) { return idx < _ca_tokens.size() ? _ca_tokens[idx] : ""; }
int _ca_parse_int(const string& s) { string t = _ca_trim(s); return t.empty() ? 0 : stoi(t); }
long long _ca_parse_ll(const string& s) { string t = _ca_trim(s); return t.empty() ? 0 : stoll(t); }
double _ca_parse_double(const string& s) { string t = _ca_trim(s); return t.empty() ? 0.0 : stod(t); }
bool _ca_parse_bool(const string& s) { string t = _ca_trim(s); return t == "true" || t == "True" || t == "1"; }

string _ca_parse_str(const string& s) {
  string t = _ca_trim(s);
  if (t.size() >= 2 && ((t.front() == '"' && t.back() == '"') || (t.front() == '\\'' && t.back() == '\\''))) {
    return t.substr(1, t.size() - 2);
  }
  return t;
}

vector<int> _ca_parse_vi(const string& s) {
  vector<int> res; string cur;
  for (char c : s) {
    if (c == '-' || isdigit((unsigned char)c)) cur += c;
    else if (!cur.empty()) { res.push_back(stoi(cur)); cur.clear(); }
  }
  if (!cur.empty()) res.push_back(stoi(cur));
  return res;
}

vector<vector<int>> _ca_parse_vvi(const string& s) {
  vector<vector<int>> res;
  int depth = 0; size_t start = string::npos;
  for (size_t i = 0; i < s.size(); ++i) {
    if (s[i] == '[') { if (depth == 1) start = i; depth++; }
    else if (s[i] == ']') { depth--; if (depth == 1 && start != string::npos) { res.push_back(_ca_parse_vi(s.substr(start, i - start + 1))); start = string::npos; } }
  }
  return res;
}

vector<string> _ca_parse_vs(const string& s) {
  vector<string> res; bool inStr = false; bool esc = false; string cur;
  for (char c : s) {
    if (esc) { cur += c; esc = false; continue; }
    if (inStr) { if (c == '\\\\') esc = true; else if (c == '"') { res.push_back(cur); cur.clear(); inStr = false; } else cur += c; }
    else if (c == '"') inStr = true;
  }
  return res;
}

vector<vector<char>> _ca_parse_vvc(const string& s) {
  vector<vector<char>> res; int depth = 0; vector<char> row; bool inStr = false;
  for (char c : s) {
    if (inStr) { if (c == '"') inStr = false; else row.push_back(c); continue; }
    if (c == '"') inStr = true;
    else if (c == '[') { depth++; if (depth == 2) row.clear(); }
    else if (c == ']') { if (depth == 2) res.push_back(row); depth--; }
  }
  return res;
}

void _ca_print_vi(const vector<int>& v) {
  cout << "[";
  for (size_t i = 0; i < v.size(); ++i) { if (i) cout << ","; cout << v[i]; }
  cout << "]" << endl;
}
${extraCppHelpers}
}

int main() {
  ios::sync_with_stdio(false);
  cin.tie(nullptr);
  string raw((istreambuf_iterator<char>(cin)), istreambuf_iterator<char>());
  _ca_tokenize(raw);
${argDecls}
  Solution _sol;
  auto _res = _sol.${sig.methodName}(${callArgs});
  ${printStmt}
  return 0;
}`;
}

function javaParamParserExpr(typeStr, idx) {
  const norm = typeStr.replace(/\s+/g, '');
  if (norm === 'int') return `_caParseInt(_caTok(tokens, ${idx}))`;
  if (norm === 'long') return `_caParseLong(_caTok(tokens, ${idx}))`;
  if (norm === 'double') return `_caParseDouble(_caTok(tokens, ${idx}))`;
  if (norm === 'boolean') return `_caParseBool(_caTok(tokens, ${idx}))`;
  if (norm === 'String') return `_caParseStr(_caTok(tokens, ${idx}))`;
  if (norm === 'int[]') return `_caParseIntArray(_caTok(tokens, ${idx}))`;
  if (norm === 'int[][]') return `_caParseInt2D(_caTok(tokens, ${idx}))`;
  if (norm === 'char[][]') return `_caParseChar2D(_caTok(tokens, ${idx}))`;
  if (norm === 'ListNode') return `_caParseList(_caTok(tokens, ${idx}))`;
  if (norm === 'TreeNode') return `_caParseTree(_caTok(tokens, ${idx}))`;
  return null;
}

function javaPrintExpr(retType, varName) {
  const norm = retType.replace(/\s+/g, '');
  if (norm === 'boolean') return `System.out.println(${varName} ? "true" : "false");`;
  if (norm === 'String') return `System.out.println("\\"" + ${varName} + "\\"");`;
  if (norm === 'int[]') return `_caPrintIntArray(${varName});`;
  if (norm === 'ListNode') return `_caPrintList(${varName});`;
  return `System.out.println(${varName});`;
}

function wrapJava(code) {
  if (/\bstatic\s+void\s+main\s*\(/.test(code)) {
    return code;
  }

  const sig = extractSolutionMethod(code, 'java');
  if (!sig) return code;

  const argExprs = sig.paramTypes.map((t, i) => javaParamParserExpr(t, i));
  if (argExprs.some((expr) => expr === null)) {
    return code;
  }

  const normalizedUserCode = code.replace(/\bpublic\s+class\s+Solution\b/, 'class Solution');
  const preamble = [normalizedUserCode.includes('import java.util.') ? '' : 'import java.util.*;'];
  if (normalizedUserCode.includes('ListNode') && !normalizedUserCode.includes('class ListNode')) {
    preamble.push('class ListNode { int val; ListNode next; ListNode() {} ListNode(int v) { val = v; } ListNode(int v, ListNode n) { val = v; next = n; } }');
  }
  if (normalizedUserCode.includes('TreeNode') && !normalizedUserCode.includes('class TreeNode')) {
    preamble.push('class TreeNode { int val; TreeNode left; TreeNode right; TreeNode() {} TreeNode(int v) { val = v; } TreeNode(int v, TreeNode l, TreeNode r) { val = v; left = l; right = r; } }');
  }

  const argDecls = sig.paramTypes
    .map((t, i) => `    ${t} _arg${i} = ${argExprs[i]};`)
    .join('\n');
  const callArgs = sig.paramTypes.map((_, i) => `_arg${i}`).join(', ');
  const printStmt = javaPrintExpr(sig.returnType, '_res');

  const needsListHelpers = normalizedUserCode.includes('ListNode');
  const needsTreeHelpers = normalizedUserCode.includes('TreeNode');
  const extraJavaHelpers = [
    needsListHelpers
      ? `  static ListNode _caParseList(String s) {
    int[] vals = _caParseIntArray(s);
    ListNode dummy = new ListNode(0), tail = dummy;
    for (int v : vals) { tail.next = new ListNode(v); tail = tail.next; }
    return dummy.next;
  }
  static void _caPrintList(ListNode head) {
    StringBuilder sb = new StringBuilder("[");
    boolean first = true;
    while (head != null) { if (!first) sb.append(","); first = false; sb.append(head.val); head = head.next; }
    sb.append("]");
    System.out.println(sb.toString());
  }`
      : '',
    needsTreeHelpers
      ? `  static TreeNode _caParseTree(String s) {
    String inner = s.trim();
    if (inner.length() < 2) return null;
    inner = inner.substring(1, inner.length() - 1).trim();
    if (inner.isEmpty()) return null;
    String[] parts = inner.split(",");
    String rootTok = parts[0].trim();
    if (rootTok.isEmpty() || "null".equals(rootTok)) return null;
    TreeNode root = new TreeNode(Integer.parseInt(rootTok));
    Queue<TreeNode> q = new LinkedList<>(); q.offer(root); int i = 1;
    while (!q.isEmpty() && i < parts.length) {
      TreeNode cur = q.poll();
      if (i < parts.length) { String t = parts[i++].trim(); if (!t.isEmpty() && !"null".equals(t)) { cur.left = new TreeNode(Integer.parseInt(t)); q.offer(cur.left); } }
      if (i < parts.length) { String t = parts[i++].trim(); if (!t.isEmpty() && !"null".equals(t)) { cur.right = new TreeNode(Integer.parseInt(t)); q.offer(cur.right); } }
    }
    return root;
  }`
      : ''
  ].filter(Boolean).join('\n');

  return `${preamble.filter(Boolean).join('\n')}\n\n${normalizedUserCode}

// --- CodeArena Execution Driver ---
public class Main {
  static String _caStripAssign(String s) {
    String t = s.trim();
    if (t.matches("^[a-zA-Z_][a-zA-Z0-9_]*\\\\s*=.*")) {
      return t.replaceFirst("^[a-zA-Z_][a-zA-Z0-9_]*\\\\s*=\\\\s*", "").trim();
    }
    return t;
  }

  static List<String> _caTokenize(String raw) {
    List<String> tokens = new ArrayList<>();
    for (String line : raw.split("\\\\r?\\\\n")) {
      String t = line.trim();
      if (t.isEmpty()) continue;
      if (t.matches("^[a-zA-Z_][a-zA-Z0-9_]*\\\\s*=.*")) {
        int depth = 0; boolean inStr = false; char q = 0; boolean esc = false; int start = 0;
        for (int i = 0; i < t.length(); i++) {
          char c = t.charAt(i);
          if (esc) { esc = false; continue; }
          if (inStr) { if (c == '\\\\') esc = true; else if (c == q) inStr = false; continue; }
          if (c == '"' || c == '\\'') { inStr = true; q = c; }
          else if (c == '[' || c == '{' || c == '(') depth++;
          else if (c == ']' || c == '}' || c == ')') depth = Math.max(0, depth - 1);
          else if (c == ',' && depth == 0) {
            String part = _caStripAssign(t.substring(start, i));
            if (!part.isEmpty()) tokens.add(part);
            start = i + 1;
          }
        }
        String tail = _caStripAssign(t.substring(start));
        if (!tail.isEmpty()) tokens.add(tail);
      } else {
        tokens.add(t);
      }
    }
    return tokens;
  }

  static String _caTok(List<String> tokens, int idx) { return idx < tokens.size() ? tokens.get(idx) : ""; }
  static int _caParseInt(String s) { return s.isEmpty() ? 0 : Integer.parseInt(s.trim()); }
  static long _caParseLong(String s) { return s.isEmpty() ? 0L : Long.parseLong(s.trim()); }
  static double _caParseDouble(String s) { return s.isEmpty() ? 0.0 : Double.parseDouble(s.trim()); }
  static boolean _caParseBool(String s) { String t = s.trim(); return "true".equalsIgnoreCase(t) || "1".equals(t); }
  static String _caParseStr(String s) {
    String t = s.trim();
    if (t.length() >= 2 && ((t.startsWith("\\"") && t.endsWith("\\"")) || (t.startsWith("'") && t.endsWith("'")))) {
      return t.substring(1, t.length() - 1);
    }
    return t;
  }

  static int[] _caParseIntArray(String s) {
    List<Integer> list = new ArrayList<>();
    StringBuilder cur = new StringBuilder();
    for (int i = 0; i < s.length(); i++) {
      char c = s.charAt(i);
      if (c == '-' || Character.isDigit(c)) cur.append(c);
      else if (cur.length() > 0) { list.add(Integer.parseInt(cur.toString())); cur.setLength(0); }
    }
    if (cur.length() > 0) list.add(Integer.parseInt(cur.toString()));
    int[] arr = new int[list.size()];
    for (int i = 0; i < list.size(); i++) arr[i] = list.get(i);
    return arr;
  }

  static int[][] _caParseInt2D(String s) {
    List<int[]> rows = new ArrayList<>();
    int depth = 0, start = -1;
    for (int i = 0; i < s.length(); i++) {
      char c = s.charAt(i);
      if (c == '[') { if (depth == 1) start = i; depth++; }
      else if (c == ']') { depth--; if (depth == 1 && start != -1) { rows.add(_caParseIntArray(s.substring(start, i + 1))); start = -1; } }
    }
    return rows.toArray(new int[0][]);
  }

  static char[][] _caParseChar2D(String s) {
    List<char[]> rows = new ArrayList<>();
    int depth = 0; List<Character> row = new ArrayList<>(); boolean inStr = false;
    for (int i = 0; i < s.length(); i++) {
      char c = s.charAt(i);
      if (inStr) { if (c == '"') inStr = false; else row.add(c); continue; }
      if (c == '"') inStr = true;
      else if (c == '[') { depth++; if (depth == 2) row = new ArrayList<>(); }
      else if (c == ']') { if (depth == 2) { char[] arr = new char[row.size()]; for (int k = 0; k < row.size(); k++) arr[k] = row.get(k); rows.add(arr); } depth--; }
    }
    return rows.toArray(new char[0][]);
  }

  static void _caPrintIntArray(int[] arr) {
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < arr.length; i++) { if (i > 0) sb.append(","); sb.append(arr[i]); }
    sb.append("]");
    System.out.println(sb.toString());
  }
${extraJavaHelpers}

  public static void main(String[] args) throws Exception {
    String raw = new String(System.in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
    List<String> tokens = _caTokenize(raw);
${argDecls}
    Solution _sol = new Solution();
    ${sig.returnType} _res = _sol.${sig.methodName}(${callArgs});
    ${printStmt}
  }
}`;
}

/**
 * Generates an execution driver around LeetCode-style functions/methods when no standalone
 * stdin/main entry point exists in the user's submission.
 */
export function wrapCodeForExecution(sourceCode, language) {
  const code = (sourceCode || '').trim();
  if (!code) return code;

  if (language === 'javascript') return wrapJavaScript(code);
  if (language === 'python') return wrapPython(code);
  if (language === 'cpp') return wrapCpp(code);
  if (language === 'java') return wrapJava(code);

  return code;
}
