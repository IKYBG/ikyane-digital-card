import type { ReactNode } from 'react';
import { LivingWave } from '@/components/qard/LivingWave';
import styles from './WorkspacePaper.module.css';
/** The shared paper horizon keeps secondary pages in the same visual family. */
export function WorkspacePaper({ children }: { children: ReactNode }) {
  return (
    <div className={styles.content}>
      <div className={styles.background} aria-hidden="true">
        <LivingWave className={styles.wave} />
      </div>
      {children}
    </div>
  );
}
