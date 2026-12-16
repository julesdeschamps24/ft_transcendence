export default function PrivacyPage() {
  return (
    <section className="box-border flex h-[calc(100vh-180px)] w-full items-center justify-center overflow-hidden bg-gray-50 px-6 py-5 max-[720px]:px-3.5 max-[720px]:py-[18px]">
      <article className="box-border h-full min-h-[280px] w-[40%] max-w-[720px] min-w-[360px] rounded-[14px] border border-[#d8eee4] bg-white p-6 shadow-[0_10px_24px_rgb(15_23_42_/_9%)] max-[720px]:h-[calc(100vh-190px)] max-[720px]:w-full max-[720px]:min-w-0 max-[720px]:p-[18px]">
        <div className="box-border h-full overflow-y-auto pr-3.5 leading-[1.7] text-[#4f625b] [&_p]:mt-0 [&_p]:mb-4 [scrollbar-color:#a8d8c2_transparent] [scrollbar-width:thin]">
          <h1 className="mt-0 mb-6 text-[30px] font-bold text-[#315d4d]">Politique de confidentialité</h1>
          <p>
            Cette politique explique comment ft_transcendence traite tes
            informations quand tu utilises l'application.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">1. Les informations utilisées</h2>
          <p>
            Nous utilisons les informations nécessaires au service : les données
            de ton compte, ton activité de jeu et les contenus que tu partages
            dans l'application.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">2. À quoi elles servent</h2>
          <p>
            Elles servent à faire fonctionner l'application, à protéger les
            comptes, à proposer les fonctions multijoueur et à améliorer
            l'expérience.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">3. Dessins et messages partagés</h2>
          <p>
            Les dessins et les messages que tu partages peuvent être vus par les
            autres utilisateurs. Ne publie pas d'informations personnelles que
            tu ne veux pas partager.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">4. Protection des données</h2>
          <p>
            Nous prenons des mesures raisonnables pour protéger les informations
            des comptes et en limiter l'accès. Aucun service en ligne ne peut
            garantir une sécurité absolue.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">5. Tes choix</h2>
          <p>
            Tu peux contacter les administrateurs du service au sujet des
            informations de ton compte, ou pour toute question sur la
            confidentialité.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#477663]">6. Mises à jour</h2>
          <p>
            Cette politique peut changer quand l'application évolue. La dernière
            version reste disponible sur cette page.
          </p>
        </div>
      </article>
    </section>
  );
}
