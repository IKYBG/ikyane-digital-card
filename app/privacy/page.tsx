import { PrivacyContent } from '@/components/auth/PrivacyContent';
import { MarketingNav } from '@/components/qard/MarketingNav';
export const metadata = { title: 'Confidentialité' };
export default function PrivacyPage() {
  return (
    <main className="qard-site legal-site">
      <MarketingNav />
      <PrivacyContent />
    </main>
  );
}
