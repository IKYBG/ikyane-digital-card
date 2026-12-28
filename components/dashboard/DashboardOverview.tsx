import { SurfaceLight } from '@/components/qard/SurfaceLight';
import { LivingWave } from '@/components/qard/LivingWave';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Pencil, Link2, QrCode } from 'lucide-react';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { ShareActions } from '@/components/dashboard/ShareActions';
import styles from '@/app/dashboard/dashboard.module.css';
import type { QardData } from '@/types/database';

export function DashboardOverview({
  data,
  url,
}: {
  data: QardData;
  url: string;
}) {
  const { profile } = data;

  return (
    <div className={`${styles.overview} q-home`}>
      <header className={styles.heading} data-workspace-arrival>
        <h1>Bonjour, {profile.display_name.split(' ')[0]}.</h1>
        <p className={styles.status} data-published={profile.published}>
          <i />
          {profile.published ? 'Qard en ligne' : 'Qard masquée'}
        </p>
      </header>
      <div className={styles.grid}>
        <div className={styles.main}>
          <Link
            scroll={false}
            className={styles.card}
            data-workspace-arrival
            href="/dashboard/editor"
            aria-label="Modifier mon identité"
          >
            <SurfaceLight />
            <div className={styles.identity}>
              {profile.avatar_url ? (
                <Image
                  className={styles.avatar}
                  src={profile.avatar_url}
                  alt=""
                  loading="eager"
                  width={120}
                  height={120}
                  sizes="(max-width: 700px) 28vw, 120px"
                />
              ) : (
                <span className={styles.avatarFallback}>
                  {profile.display_name.charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <h2>{profile.display_name}</h2>
                <p>{profile.headline}</p>
              </div>
              <span className={styles.edit} aria-hidden="true">
                <Pencil size={22} />
              </span>
            </div>
          </Link>
          <Link
            scroll={false}
            className={styles.ticket}
            data-workspace-arrival
            href="/dashboard/qr"
          >
            <span className={styles.qrTile}>
              <QrCode size={48} strokeWidth={2.2} />
            </span>
            <span>
              <strong>Mon QR code</strong>
              <span className={styles.ticketAction}>
                Afficher <ArrowUpRight size={20} />
              </span>
            </span>
          </Link>
          <div className={styles.actions} data-workspace-arrival>
            <Link scroll={false} href="/dashboard/editor">
              <Pencil size={20} /> Modifier
            </Link>
            <QardPreviewDialog data={data} />
          </div>
          <section className={styles.share} data-workspace-arrival>
            <LivingWave className={styles.shareWave} />
            <p className={styles.shareLabel}>Votre lien personnel</p>
            <a
              className={styles.url}
              href={url}
              target="_blank"
              rel="noreferrer"
              aria-label="Ouvrir ma Qard publique"
            >
              <Link2 size={24} />
              <span>{url.replace(/^https?:\/\//, '')}</span>
              <ArrowUpRight size={18} />
            </a>
            <ShareActions url={url} published={profile.published} />
          </section>
        </div>
      </div>
    </div>
  );
}
