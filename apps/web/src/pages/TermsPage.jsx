export default function TermsPage() {
  return (
    <section className="box-border flex h-[calc(100vh-180px)] w-full items-center justify-center overflow-hidden bg-gray-50 px-6 py-5 max-[720px]:px-3.5 max-[720px]:py-[18px]">
      <article className="box-border h-full min-h-[280px] w-[40%] max-w-[720px] min-w-[360px] rounded-[14px] border border-gray-200 bg-white p-6 shadow-[0_10px_24px_rgb(15_23_42_/_9%)] max-[720px]:h-[calc(100vh-190px)] max-[720px]:w-full max-[720px]:min-w-0 max-[720px]:p-[18px]">
        <div className="box-border h-full overflow-y-auto pr-3.5 leading-[1.7] text-[#52657a] [&_p]:mt-0 [&_p]:mb-4 [scrollbar-color:#a9c8e8_transparent] [scrollbar-width:thin]">
          <h1 className="mt-0 mb-6 text-[30px] font-bold text-[#31577a]">Conditions d'utilisation</h1>
          <p>
            Ces conditions fixent les règles d'utilisation de ft_transcendence.
            En utilisant l'application, tu acceptes de les respecter.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#4a6b89]">1. Utiliser le service</h2>
          <p>
            Utilise le service de façon responsable et dans le respect des lois.
            Tu es responsable de ce qui est fait avec ton compte.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#4a6b89]">2. Comptes</h2>
          <p>
            Garde les informations de ton compte exactes et tes identifiants
            privés. Préviens les administrateurs si tu penses que quelqu'un
            d'autre a accès à ton compte.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#4a6b89]">3. Règles de la communauté</h2>
          <p>
            N'utilise pas le service pour harceler les autres, partager des
            contenus illégaux ou gâcher la partie des autres joueurs.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#4a6b89]">4. Dessins et contenus partagés</h2>
          <p>
            Les dessins partagés doivent respecter les autres utilisateurs et la
            loi. Ne publie rien de haineux, violent, sexuellement explicite,
            discriminatoire, ou fait pour menacer ou harceler quelqu'un. Tu
            restes responsable de ce que tu crées et partages.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#4a6b89]">5. Propos obscènes ou insultants</h2>
          <p>
            Les propos obscènes, sexuellement explicites, insultants, haineux ou
            menaçants sont interdits dans les messages, les dessins, les pseudos
            et partout ailleurs sur le service. Un contenu qui enfreint ces
            règles peut être retiré, et le compte limité ou suspendu.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#4a6b89]">6. Sécurité du compte</h2>
          <p>
            Tu es responsable de la confidentialité de ton mot de passe et des
            informations de ton compte. Ne partage pas tes identifiants et ne
            laisse personne d'autre utiliser ton compte. Signale vite tout accès
            suspect et choisis un mot de passe solide et unique.
          </p>
          <h2 className="mt-7 mb-2 text-lg text-[#4a6b89]">7. Modification des conditions</h2>
          <p>
            Ces conditions peuvent changer quand l'application évolue. Continuer
            à utiliser le service après une mise à jour vaut acceptation des
            nouvelles conditions.
          </p>
        </div>
      </article>
    </section>
  );
}
