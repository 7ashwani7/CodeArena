import { Navbar } from '../components/common/Navbar/Navbar';
import { Footer } from '../components/common/Footer/Footer';
import styles from './MainLayout.module.css';

/**
 * Main application layout wrapping Navbar, page content, and Footer.
 */
export function MainLayout({ children, healthState }) {
  return (
    <div className={styles.layoutWrapper}>
      <Navbar />
      <main className={styles.mainContent}>
        {children}
      </main>
      <Footer healthState={healthState} />
    </div>
  );
}

export default MainLayout;
