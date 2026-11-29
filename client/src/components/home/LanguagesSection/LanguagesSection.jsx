import { useState } from 'react';
import { Cpu, Clock, HardDrive } from 'lucide-react';
import { Tabs, TabPanel } from '../../common/Tabs/Tabs';
import { Card } from '../../common/Card/Card';
import styles from './LanguagesSection.module.css';

const LANGUAGES = [
  {
    id: 'javascript',
    label: 'JavaScript',
    runtime: 'Node.js 12.14.0',
    judgeId: 63,
    filename: 'solution.js',
    snippet: `function validParentheses(s) {
  const stack = [];
  const pairs = { ')': '(', '}': '{', ']': '[' };
  for (const ch of s) {
    if (ch in pairs) {
      if (stack.pop() !== pairs[ch]) return false;
    } else {
      stack.push(ch);
    }
  }
  return stack.length === 0;
}`
  },
  {
    id: 'python',
    label: 'Python 3',
    runtime: 'CPython 3.8.1',
    judgeId: 71,
    filename: 'solution.py',
    snippet: `class Solution:
    def isValid(self, s: str) -> bool:
        stack = []
        mapping = {")": "(", "}": "{", "]": "["}
        for char in s:
            if char in mapping:
                top = stack.pop() if stack else "#"
                if mapping[char] != top:
                    return False
            else:
                stack.append(char)
        return not stack`
  },
  {
    id: 'cpp',
    label: 'C++',
    runtime: 'GCC 9.2.0 (C++17)',
    judgeId: 54,
    filename: 'solution.cpp',
    snippet: `class Solution {
public:
    bool isValid(string s) {
        stack<char> st;
        for (char c : s) {
            if (c == '(' || c == '{' || c == '[') st.push(c);
            else {
                if (st.empty()) return false;
                if (c == ')' && st.top() != '(') return false;
                if (c == '}' && st.top() != '{') return false;
                if (c == ']' && st.top() != '[') return false;
                st.pop();
            }
        }
        return st.empty();
    }
};`
  },
  {
    id: 'java',
    label: 'Java',
    runtime: 'OpenJDK 13.0.1',
    judgeId: 62,
    filename: 'Solution.java',
    snippet: `class Solution {
    public boolean isValid(String s) {
        Deque<Character> stack = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if (c == '(') stack.push(')');
            else if (c == '{') stack.push('}');
            else if (c == '[') stack.push(']');
            else if (stack.isEmpty() || stack.pop() != c) return false;
        }
        return stack.isEmpty();
    }
}`
  }
];

export function LanguagesSection() {
  const [activeLang, setActiveLang] = useState('javascript');
  const selected = LANGUAGES.find((l) => l.id === activeLang) || LANGUAGES[0];

  const tabs = LANGUAGES.map((lang) => ({
    id: lang.id,
    label: lang.label
  }));

  return (
    <section className={styles.section} id="languages">
      <div className={styles.layout}>
        <div className={styles.infoColumn}>
          <span className={styles.eyebrow}>Multi-Language Runtimes</span>
          <h2 className={styles.title}>Write Code in Your Preferred Language</h2>
          <p className={styles.subtitle}>
            CodeArena compiles and evaluates solutions in four standard technical interview languages via isolated Judge0 CE containers.
          </p>

          <div className={styles.limitsList}>
            <div className={styles.limitItem}>
              <Clock size={15} className={styles.limitIcon} />
              <span><strong>2.0s</strong> CPU time limit per test case</span>
            </div>
            <div className={styles.limitItem}>
              <HardDrive size={15} className={styles.limitIcon} />
              <span><strong>128 MB</strong> memory allocation ceiling</span>
            </div>
            <div className={styles.limitItem}>
              <Cpu size={15} className={styles.limitIcon} />
              <span><strong>64 KB</strong> maximum source payload size</span>
            </div>
          </div>
        </div>

        <Card bordered padding="none" className={styles.codeCard}>
          <div className={styles.cardHeader}>
            <Tabs
              tabs={tabs}
              activeTab={activeLang}
              onChange={setActiveLang}
              variant="boxed"
              size="sm"
            />
          </div>

          <TabPanel active={true}>
            <div className={styles.codeHeaderBar}>
              <span className={styles.filename}>{selected.filename}</span>
              <span className={styles.runtimeMeta}>
                {selected.runtime} (ID: {selected.judgeId})
              </span>
            </div>
            <pre className={styles.codeBody}>
              <code>{selected.snippet}</code>
            </pre>
          </TabPanel>
        </Card>
      </div>
    </section>
  );
}
