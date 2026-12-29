import type { ReactNode } from 'react';
import styles from './WorkspacePaper.module.css';

export function WorkspacePaper({ children }: { children: ReactNode }) {
  return <div className={styles.content}>{children}</div>;
}
