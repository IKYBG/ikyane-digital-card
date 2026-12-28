import { TermsContent } from '@/components/auth/TermsContent';
import { MarketingNav } from '@/components/qard/MarketingNav';
export const metadata = { title: 'Conditions d’utilisation' };
export default function TermsPage() {
  return (
    <main className="qard-site legal-site">
      <MarketingNav />
      <TermsContent />
    </main>
  );
}
