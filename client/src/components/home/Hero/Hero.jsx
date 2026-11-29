import { Link } from 'react-router-dom';
import { ArrowRight, Play, Terminal, CheckCircle2 } from 'lucide-react';
import { Button } from '../../common/Button/Button';
import { Badge } from '../../common/Badge/Badge';
import styles from './Hero.module.css';

export function Hero({ featuredSlug = 'two-sum' }) {
  return (
    <section className={styles.hero} id="hero">
      <div className={styles.content}>
        <div className={styles.kicker}>
          <Terminal size={14} />
          <span>Algorithmic Practice & Automated Evaluation</span>
        </div>

        <h1 className={styles.title}>
          Master Problem Solving. Build Your Coding Skills.
        </h1>

        <p className={styles.description}>
          Practice programming problems, write code in your favorite language, and improve your problem-solving skills with instant evaluation.
        </p>

        <div className={styles.actions}>
          <Link to={`/problems/${featuredSlug}`}>
            <Button variant="primary" size="lg" icon={<Play size={15} />} iconPosition="left">
              Start Solving
            </Button>
          </Link>
          <Link to="/problems">
            <Button variant="outline" size="lg" icon={<ArrowRight size={15} />} iconPosition="right">
              Explore Problems
            </Button>
          </Link>
        </div>
      </div>

      <div className={styles.previewPanel}>
        <div className={styles.panelHeader}>
          <div className={styles.panelFileInfo}>
            <span className={styles.fileName}>two-sum.js</span>
            <Badge variant="easy">Easy</Badge>
          </div>
          <span className={styles.runtimeLabel}>Node.js · Sandbox</span>
        </div>

        <pre className={styles.codeBlock}>
          <code>
            <span className={styles.comment}>{'// Given nums and target, return matching indices\n'}</span>
            <span className={styles.keyword}>function</span> <span className={styles.func}>twoSum</span>(nums, target) &#123;{'\n'}
            {'  '}<span className={styles.keyword}>const</span> seen = <span className={styles.keyword}>new</span> <span className={styles.func}>Map</span>();{'\n'}
            {'  '}<span className={styles.keyword}>for</span> (<span className={styles.keyword}>let</span> i = 0; i &lt; nums.length; i++) &#123;{'\n'}
            {'    '}<span className={styles.keyword}>const</span> diff = target - nums[i];{'\n'}
            {'    '}<span className={styles.keyword}>if</span> (seen.<span className={styles.func}>has</span>(diff)) &#123;{'\n'}
            {'      '}<span className={styles.keyword}>return</span> [seen.<span className={styles.func}>get</span>(diff), i];{'\n'}
            {'    '}&#125;{'\n'}
            {'    '}seen.<span className={styles.func}>set</span>(nums[i], i);{'\n'}
            {'  '}&#125;{'\n'}
            {'  '}<span className={styles.keyword}>return</span> [];{'\n'}
            &#125;
          </code>
        </pre>

        <div className={styles.panelFooter}>
          <div className={styles.verdictStatus}>
            <CheckCircle2 size={15} className={styles.verdictIcon} />
            <span>Accepted — Sample test cases verified</span>
          </div>
          <span className={styles.verdictMeta}>Judge0 CE</span>
        </div>
      </div>
    </section>
  );
}
