# WhatsApp Growth — fondation hors ligne

Cette branche prépare le workflow commercial de Mathilde et Tim, sans connexion Meta et sans envoi. Elle ne modifie aucune page publique ni aucune table Supabase.

## Utilisation du module
`whatsapp-growth.mjs` exporte normalizePhone, whatsappLink, publicCatalogueEligible, marketingEligible, matchBuyer, draftCampaign. Les entrées sont des DTO métier explicites à adapter aux données réellement autorisées du CRM; aucune identité d'agent fictive ne doit être utilisée en production. Le filtre catalogue exige les identifiants réels de Mathilde et Tim, statut disponible, droit de publication explicite et absence de confidentialité/off-market. Le matching interne et la diffusion restent distincts: seules les données disponibles et autorisées peuvent être proposées. Les brouillons exigent un contrôle humain, des consentements traçables et un modèle Meta approuvé si requis. Les liens wa.me ouvrent une conversation, ne l'envoient pas.

Test local: `node --test tests/whatsapp-growth.test.mjs`. Intégrer ces tests au pipeline global au moment du raccordement au CRM.

## Prochaines étapes techniques
1. Identifier et confirmer le numéro pro et les identifiants agents; aucune valeur par défaut.
2. Vérifier Coexistence +689 et les politiques Meta, permissions, coûts et catalogue immobilier. Pas d'automatisation non officielle ni migration de numéro sans accord.
3. Adapter les DTO aux données existantes; protéger les données par RLS et traitements côté serveur; ne pas stocker de données privées dans GitHub (dépôt public).
4. Brancher le module à un backend authentifié et à l'espace acquéreurs; ajouter le suivi KW Impact après déduplication.
5. Connecter webhooks officiels et IA en mode brouillon seulement, puis tester en bac à sable. Aucune campagne réelle sans validation, consentement et conditions Meta.
6. Exécuter pnpm test et les tests visuels lorsque l’interface est modifiée; ouvrir une prévisualisation avant toute fusion.

Documentation officielle : https://developers.facebook.com/documentation/business-messaging/whatsapp/overview ; https://business.whatsapp.com/policy ; https://www.whatsapp.com/legal/business-solution-terms/.
