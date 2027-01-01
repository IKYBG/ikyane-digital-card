import {
  BriefcaseBusiness,
  GraduationCap,
  MapPin,
  Waypoints,
} from 'lucide-react';
import type { QardData } from '@/types/database';
import styles from './QardPreview.module.css';

type Facts = Pick<
  QardData['profile'],
  'job_title' | 'headline' | 'company' | 'location' | 'bio'
>;

export function IdentityFacts({
  profile,
  hidden,
  className,
}: {
  profile: Facts;
  hidden?: boolean;
  className?: string;
}) {
  const { job_title, headline, company, location, bio } = profile;
  return (
    <div
      className={
        className
          ? styles.identityFacts + ' ' + className
          : styles.identityFacts
      }
      hidden={hidden}
    >
      {job_title && job_title !== headline && (
        <p>
          <BriefcaseBusiness />
          <span>{job_title}</span>
        </p>
      )}
      {company && (
        <p>
          <GraduationCap />
          <span>{company}</span>
        </p>
      )}
      {location && (
        <p>
          <MapPin />
          <span>{location}</span>
        </p>
      )}
      {bio && (
        <p className={styles.bio}>
          <Waypoints />
          <span>{bio}</span>
        </p>
      )}
    </div>
  );
}
