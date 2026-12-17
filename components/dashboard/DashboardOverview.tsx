import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  ArrowUpRight,
  Pencil,
  Link2,
  Palette,
  QrCode,
  UserRoundPen,
} from 'lucide-react';
import { QardPreviewDialog } from '@/components/qard/QardPreviewDialog';
import { ShareActions } from '@/components/dashboard/ShareActions';
import styles from '@/app/dashboard/dashboard.module.css';
import type { QardData } from '@/types/database';

export function DashboardOverview({
  data,
  url,
  metrics,
}: {
  data: QardData;
  url: string;
  metrics: React.ReactNode;
}) {
  const { profile, links, appearance } = data;
  const nextStep = !profile.avatar_url
    ? {
        title: 'Ajoutez votre photo',
        text: 'Une Qard avec un visage inspire davantage confiance.',
        href: '/dashboard/editor',
        label: 'Ajouter ma photo',
        icon: UserRoundPen,
      }
    : links.length < 2
      ? {
          title: 'Ajoutez vos contacts',
          text: 'Rendez vos moyens de contact accessibles en un geste.',
          href: '/dashboard/links',
          label: 'Ajouter un contact',
          icon: Link2,
        }
      : appearance.theme === 'midnight-glass'
        ? {
            title: 'Choisissez votre style',
            text: 'Adaptez la Qard à votre identité en quelques secondes.',
            href: '/dashboard/appearance',
            label: 'Choisir un style',
            icon: Palette,
          }
        : {
            title: 'Votre Qard est prête',
            text: 'Téléchargez son QR code pour la partager partout.',
            href: '/dashboard/qr',
            label: 'Voir mon QR code',
            icon: QrCode,
          };
  const NextIcon = nextStep.icon;

  return (
    <div className={`${styles.overview} q-home`}>
      <header className={styles.heading}>
        <h1>Bonjour, {profile.display_name.split(' ')[0]}.</h1>
        <p className={styles.status} data-published={profile.published}>
          <i />
          {profile.published ? 'Qard en ligne' : 'Qard masquée'}
        </p>
      </header>
      <div className={styles.grid}>
        <div className={styles.main}>
          <article className={styles.card}>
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
              <Link
                className={styles.edit}
                href="/dashboard/editor"
                aria-label="Modifier mon identité"
              >
                <Pencil size={22} />
              </Link>
            </div>
            <Link className={styles.ticket} href="/dashboard/qr">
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
          </article>
          <div className={styles.actions}>
            <Link href="/dashboard/editor">
              <Pencil size={20} /> Modifier
            </Link>
            <QardPreviewDialog data={data} />
          </div>
          <section className={styles.share}>
            <p className={styles.url}>
              <Link2 size={24} />
              <span>{url.replace(/^https?:\/\//, '')}</span>
            </p>
            <ShareActions url={url} published={profile.published} />
          </section>
        </div>
        <div className={styles.side}>
          <article className={styles.sideCard}>
            <span className={styles.sideLabel}>Prochaine action</span>
            <div className={styles.nextAction}>
              <NextIcon size={21} />
              <div>
                <strong>{nextStep.title}</strong>
                <p>{nextStep.text}</p>
              </div>
            </div>
            <Link className={styles.textLink} href={nextStep.href}>
              {nextStep.label} <ArrowRight size={15} />
            </Link>
          </article>

          {metrics}
        </div>
      </div>
    </div>
  );
}

export function DashboardMetrics({
  views,
  clicks,
}: {
  views: number | null;
  clicks: number | null;
}) {
  return (
    <article className={styles.sideCard}>
      <span className={styles.sideLabel}>7 derniers jours</span>
      <div className={styles.metrics}>
        <div className={styles.metric}>
          <strong>{views ?? '—'}</strong>
          <span>Vues</span>
        </div>
        <div className={styles.metric}>
          <strong>{clicks ?? '—'}</strong>
          <span>Actions</span>
        </div>
        <div className={styles.metric}>
          <strong>
            {views === null || clicks === null
              ? '—'
              : `${views ? Math.round((clicks / views) * 100) : 0}%`}
          </strong>
          <span>Taux</span>
        </div>
      </div>
      <Link className={styles.textLink} href="/dashboard/analytics">
        <BarChart3 size={15} /> Voir les statistiques
      </Link>
    </article>
  );
}
