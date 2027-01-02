export function PrivacyContent() {
  return (
    <article className="legal-copy">
      <span>Confidentialité</span>
      <h1>Votre Qard vous appartient.</h1>
      <p>Dernière mise à jour le 2 janvier 2027.</p>
      <h2>Données traitées</h2>
      <p>
        Qard traite les informations de compte nécessaires à l’authentification,
        les informations que vous choisissez de publier sur votre Qard, les
        fichiers que vous téléversez et les événements d’usage utiles aux
        analytics.
      </p>
      <p>
        Si vous choisissez Apple ou Google pour vous connecter, le service
        choisi confirme votre identité auprès de Supabase et peut lui
        transmettre votre adresse e-mail et votre nom. Qard ne reçoit pas votre
        mot de passe Apple ou Google. Vous choisissez ensuite les informations
        visibles sur votre carte.
      </p>
      <h2>Données publiques</h2>
      <p>
        Une Qard publiée peut afficher votre nom, votre photo, votre bio, vos
        coordonnées et vos réseaux. Vous contrôlez ces informations depuis le
        tableau de bord et vous pouvez masquer votre Qard à tout moment.
      </p>
      <p>
        Si vous activez « Mes services », les photos, descriptions et tarifs des
        services visibles sont publics sur votre carte publiée. Vous pouvez
        masquer un service ou toute la liste. Une personne ayant déjà enregistré
        une image en conserve sa copie.
      </p>
      <h2>Amis</h2>
      <p>
        Vos invitations et votre liste d’amis restent privées. Une invitation
        présente votre nom, votre photo et votre identifiant publics à son
        destinataire. Une visite ou un scan ne crée aucun lien d’amitié. Après
        acceptation, chaque personne choisit si ses amis peuvent ouvrir sa carte
        et partager son QR code depuis Amis. Cette option est désactivée par
        défaut. La désactiver ne retire pas les liens déjà transmis. Vous pouvez
        masquer votre carte, retirer un ami ou bloquer ses invitations.
      </p>
      <p>
        Si vous activez les notifications sur iPhone, Qard associe un jeton
        Apple à votre session pour vous signaler les demandes d’ami. Le message
        ne contient aucun nom. Le jeton est supprimé lorsque vous désactivez
        cette option dans Amis ou que votre session est supprimée.
      </p>
      <h2>Analytics</h2>
      <p>
        Qard enregistre les vues, clics et téléchargements associés à une Qard.
        Aucune adresse IP brute n’est conservée dans la base analytics. Le pays,
        le navigateur et le type d’appareil peuvent être enregistrés sous forme
        limitée.
      </p>
      <h2>Finalités et conservation</h2>
      <p>
        Les données servent à fournir le service, sécuriser les comptes,
        afficher les profils et produire les statistiques demandées. Elles sont
        conservées tant que le compte reste actif, puis supprimées avec
        celui-ci, sous réserve des obligations légales applicables.
      </p>
      <h2>Vos droits</h2>
      <p>
        Vous pouvez consulter, corriger, exporter ou supprimer vos informations.
        La suppression du compte est disponible dans les réglages. Pour une
        demande complémentaire, utilisez le canal de contact légal renseigné par
        l’exploitant lors du déploiement.
      </p>
      <h2>Sous-traitants</h2>
      <p>
        Le service s’appuie notamment sur Vercel pour l’hébergement applicatif
        et Supabase pour l’authentification, la base de données et les fichiers.
        L’exploitant doit compléter ses coordonnées, ses durées définitives et
        la liste de ses sous-traitants avant ouverture commerciale.
      </p>
    </article>
  );
}
