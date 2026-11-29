import { Search, Code2, Play, CheckCircle2 } from 'lucide-react';
import { Card, CardContent } from '../../common/Card/Card';
import styles from './HowItWorks.module.css';

const STEPS = [
  {
    number: '01',
    icon: Search,
    title: 'Select a Challenge',
    description: 'Filter problems by difficulty or topic tag in the catalogue and review input constraints and examples.'
  },
  {
    number: '02',
    icon: Code2,
    title: 'Write Your Solution',
    description: 'Code directly inside the integrated Monaco editor using starter templates for JavaScript, Python, C++, or Java.'
  },
  {
    number: '03',
    icon: Play,
    title: 'Run Sample Tests',
    description: 'Execute your code against public test cases to inspect standard output, runtime latency, and potential edge cases.'
  },
  {
    number: '04',
    icon: CheckCircle2,
    title: 'Submit & Track Progress',
    description: 'Submit to evaluate against hidden judge cases and record accepted verdicts on your developer dashboard.'
  }
];

export function HowItWorks() {
  return (
    <section className={styles.section} id="how-it-works">
      <div className={styles.header}>
        <span className={styles.eyebrow}>Workflow</span>
        <h2 className={styles.title}>How CodeArena Works</h2>
        <p className={styles.subtitle}>
          A straightforward four-step cycle from problem discovery to verified solution submission.
        </p>
      </div>

      <div className={styles.grid}>
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <Card key={step.number} bordered padding="md" className={styles.stepCard}>
              <CardContent className={styles.cardBody}>
                <div className={styles.topRow}>
                  <span className={styles.stepNumber}>{step.number}</span>
                  <div className={styles.iconBox}>
                    <Icon size={16} />
                  </div>
                </div>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepDescription}>{step.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
