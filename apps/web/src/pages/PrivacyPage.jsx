export default function PrivacyPage() {
  return (
    <section className="box-border flex h-[calc(100vh-180px)] w-full items-center justify-center overflow-hidden bg-gray-50 px-6 py-5 max-[720px]:px-3.5 max-[720px]:py-[18px]">
      <article className="box-border h-full min-h-[280px] w-[40%] max-w-[720px] min-w-[360px] rounded-[14px] border border-[#d8eee4] bg-white p-6 shadow-[0_10px_24px_rgb(15_23_42_/_9%)] max-[720px]:h-[calc(100vh-190px)] max-[720px]:w-full max-[720px]:min-w-0 max-[720px]:p-[18px]">
        <div className="box-border h-full overflow-y-auto pr-3.5 leading-[1.7] text-[#4f625b] [&_p]:mt-0 [&_p]:mb-4 [scrollbar-color:#a8d8c2_transparent] [scrollbar-width:thin]">
          <h1 className="mt-0 mb-6 text-[30px] font-bold text-[#315d4d]">Politique de confidentialité</h1>
          <p>
            Cette page explique quelles données ft_transcendence enregistre,
            pourquoi, qui peut les voir et comment les faire supprimer.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">1. Qui s'occupe de tes données</h2>
          <p>
            ft_transcendence est un projet étudiant de l'école 42, réalisé par
            judescha, julifern, aaitbrah et alaualik. Les données sont gardées
            dans une base PostgreSQL et un dossier de fichiers, sur le serveur
            qui fait tourner l'application. Elles ne sont ni vendues, ni
            utilisées pour de la publicité.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">2. Ce que nous enregistrons</h2>
          <ul className="my-0 list-disc space-y-2 pl-6">
            <li>
              Ton compte : adresse e-mail, pseudo, date d'inscription et mot de
              passe. Le mot de passe n'est jamais gardé en clair : seulement son
              empreinte, calculée avec scrypt et un sel propre à chaque compte.
            </li>
            <li>Ton profil : ta bio et ton avatar, si tu en ajoutes.</li>
            <li>
              Tes connexions : pour chaque session, l'adresse IP et le
              navigateur utilisés.
            </li>
            <li>
              La double authentification, si tu l'actives : son secret, chiffré,
              et tes codes de secours.
            </li>
            <li>
              La connexion avec GitHub, si tu l'utilises : ton identifiant
              GitHub, ton adresse e-mail et le jeton d'accès renvoyé par GitHub.
              Nous ne demandons que la lecture de ton profil public et de ton
              adresse e-mail, et le jeton ne sert à rien d'autre.
            </li>
            <li>
              Ce que tu crées : dessins, traits sur les tableaux, fichiers
              envoyés dans un salon, messages privés, votes, amis,
              participations au défi du jour, points et badges.
            </li>
          </ul>

          <h2 className="mt-7 mb-2 text-lg text-[#477663]">3. À quoi elles servent</h2>
          <p>
            À t'identifier et protéger ton compte, à afficher ton profil, tes
            dessins et ton classement, et à faire marcher le chat, les salons et
            les parties. Il n'y a ni publicité, ni mesure d'audience.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">4. Qui voit quoi</h2>
          <ul className="my-0 list-disc space-y-2 pl-6">
            <li>
              Les autres utilisateurs connectés voient ton profil public :
              pseudo, avatar, bio, date d'inscription, statut en ligne,
              statistiques et badges. Ils voient aussi les dessins que tu
              publies dans la galerie et ta place au classement.
            </li>
            <li>
              Tes amis sont prévenus quand tu te connectes ou te déconnectes.
            </li>
            <li>
              Tes messages privés ne sont visibles que par toi et la personne à
              qui tu écris.
            </li>
            <li>
              Les tableaux et les fichiers d'un salon ne sont visibles que par
              ses membres.
            </li>
            <li>
              Ton adresse e-mail n'est jamais montrée aux autres utilisateurs.
            </li>
            <li>
              Les personnes qui administrent le serveur ont techniquement accès
              à la base de données.
            </li>
          </ul>

          <h2 className="mt-7 mb-2 text-lg text-[#477663]">5. Cookies</h2>
          <p>
            Un seul cookie garde ta session ouverte. Il est inaccessible au
            JavaScript, envoyé seulement en HTTPS, et expire après 7 jours sans
            visite. Pendant une connexion avec double authentification, un
            second cookie temporaire attend ton code. Il n'y a aucun cookie
            publicitaire ni de mesure d'audience.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">6. Services extérieurs</h2>
          <p>
            GitHub reçoit ta demande de connexion seulement si tu choisis «
            Continuer avec GitHub ». La police d'écriture est chargée depuis
            Google Fonts : ton navigateur contacte alors les serveurs de Google,
            qui voient ton adresse IP. Aucun autre service ne reçoit tes
            données.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">7. Sécurité</h2>
          <p>
            Tout passe en HTTPS. Les mots de passe sont hachés, le secret de la
            double authentification est chiffré, et chaque fichier envoyé est
            vérifié sur son contenu, pas sur son nom. Aucun service en ligne ne
            peut toutefois garantir une sécurité absolue.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">8. Durée de conservation et tes droits</h2>
          <p>
            Tes données sont gardées tant que ton compte existe. Tu peux
            supprimer toi-même tes dessins, les fichiers que tu as envoyés et
            ton avatar, et retirer des amis.
          </p>
          <p>
            Pour obtenir une copie de tes données, les corriger ou supprimer ton
            compte avec tout ce qui y est rattaché, écris à l'un des membres de
            l'équipe sur le Slack de 42. Ce sont les droits d'accès, de
            rectification et d'effacement prévus par le RGPD.
          </p>

          <h2 className="mt-7 mb-2 text-lg text-[#477663]">9. Mises à jour</h2>
          <p>
            Cette politique change quand l'application évolue. Dernière mise à
            jour : 14 décembre 2026.
          </p>
        </div>
      </article>
    </section>
  );
}
