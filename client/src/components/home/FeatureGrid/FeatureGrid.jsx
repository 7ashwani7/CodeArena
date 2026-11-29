import { Code2, Cpu, Terminal, Layers, BarChart3, ShieldCheck } from 'lucide-react';
import { Card, CardContent } from '../../common/Card/Card';
import styles from './FeatureGrid.module.css';

const FEATURES = [
  {
    icon: Code2,
    title: 'Monaco Code Editor',
    description: 'Powered by the VS Code editor engine with syntax highlighting, intelligent indentation, bracket matching, and dark/light theme parity.'
  },
  {
    icon: Cpu,
    title: 'Sandboxed Code Execution',
    description: 'Code runs inside isolated Judge0 CE containers enforcing 2.0s CPU limits and 128 MB memory caps against hidden evaluation suites.'
  },
  {
    icon: Terminal,
    title: 'Instant Test Feedback',
    description: 'Execute solutions against public example test cases in real time to verify outputs, inspect runtime latency, and catch edge cases.'
  },
  {
    icon: Layers,
    title: 'Structured Problem Bank',
    description: 'Browse algorithmic challenges organized by Easy, Medium, and Hard difficulties, computer science topic tags, and keyword search.'
  },
  {
    icon: BarChart3,
    title: 'Progress & Submission Logs',
    description: 'Review chronological submission history, track solved problems across difficulty tiers, and monitor topic mastery on your dashboard.'
  },
  {
    icon: ShieldCheck,
    title: 'Secure Session Architecture',
    description: 'Authentication uses JWT tokens sealed in HTTP-only cookies paired with double-submit CSRF protection and strict testcase redaction.'
  }
];

export function FeatureGrid() {
  return (
    <section className={styles.section} id="features">
      <div className={styles.header}>
        <span className={styles.eyebrow}>Platform Capabilities</span>
        <h2 className={styles.title}>Built for Focused Engineering Practice</h2>
        <p className={styles.subtitle}>
          Every component is engineered to provide a clean, responsive coding environment without visual clutter.
        </p>
      </div>

      <div className={styles.grid}>
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <Card key={feature.title} hoverable bordered padding="md">
              <CardContent className={styles.cardBody}>
                <div className={styles.iconWrapper}>
                  <Icon size={18} />
                </div>
                <h3 className={styles.cardTitle}>{feature.title}</h3>
                <p className={styles.cardDescription}>{feature.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
