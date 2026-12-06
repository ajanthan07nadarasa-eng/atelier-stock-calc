# Atelier Stock Calc — Guide d'utilisation

Version 1.0.0 — format de données 1.

## 1. À quoi sert Atelier Stock Calc, et pour qui

Atelier Stock Calc est un petit outil qui s'ouvre dans votre navigateur. Il aide un petit atelier (savonnerie, bougies, cosmétiques maison, fabrication artisanale…) à :

- connaître le **coût de revient matière** de ses produits ;
- suivre le **stock** de ses matières premières et de ses produits finis ;
- être **alerté** quand une matière est presque épuisée ;
- voir l'effet d'une production ou d'une vente sur son stock.

Il est prévu pour une seule personne, sur un seul appareil, avec quelques dizaines à quelques centaines de références.

## 2. Démarrer

1. Ouvrez le dossier de l'application.
2. Faites un **double-clic sur `index.html`**. L'application s'ouvre dans votre navigateur (Chrome, Edge ou Firefox récents sur ordinateur).

Il n'y a ni compte, ni installation, ni connexion Internet à prévoir. L'application n'envoie aucune donnée.

> Ne déplacez pas et ne renommez pas le dossier une fois que vous avez commencé à saisir des données : selon le navigateur, vos données sont rattachées à l'emplacement du fichier (voir la rubrique 10).

## 3. Découvrir avec l'atelier de démonstration

Dans le **Tableau de bord**, cliquez sur « Charger un atelier de démonstration ». Vous obtenez une savonnerie fictive : 8 matières, 4 produits et un petit historique. Un bandeau rappelle que ces données ne sont pas les vôtres.

Quand vous avez fini de regarder : **Paramètres**, puis « Effacer toutes les données ». Vous repartez d'un atelier vide. (Si vous voulez garder la démonstration pour plus tard, exportez-la d'abord, voir la rubrique 8.)

## 4. Saisir ses matières, ses produits et ses recettes

**Matières premières.** « Ajouter une matière » : nom, catégorie (facultative), unité de mesure (kg, g, L, mL ou unité), coût d'achat **par unité** (par exemple 6,50 € par kg), quantité en stock et seuil d'alerte.

- L'**unité d'une matière ne peut plus être modifiée** après sa création. En cas d'erreur, créez une nouvelle matière avec la bonne unité, remplacez l'ancienne dans les recettes, puis supprimez-la.
- Le **seuil d'alerte** est le niveau de stock à partir duquel la matière est signalée. Avec 0, il n'y a pas d'alerte « Stock bas » (seule l'alerte « Épuisé » reste possible).
- Les nombres s'écrivent avec une virgule ou un point : `12,5` ou `12.5`. Six décimales au maximum.

**Produits et recettes.** Il faut d'abord avoir créé au moins une matière. « Ajouter un produit » : nom, description, puis la **recette pour UNE unité fabriquée** (de 1 à 30 lignes, chaque matière une seule fois). Pour chaque ligne vous choisissez une unité de la même famille que la matière (par exemple des grammes pour une matière suivie en kilogrammes). Vous pouvez aussi indiquer le coût de main-d'œuvre, le coût d'emballage, un prix de vente (facultatif) et le stock de départ. Un aperçu des coûts se met à jour pendant la saisie.

Il n'y a pas de conversion entre masse et volume (pas de densité) : on ne peut pas saisir des mL pour une matière suivie en kg.

## 5. Lire les coûts

Pour chaque produit (liste « Produits et recettes », bouton « Voir le coût » pour le détail) :

| Terme | Calcul |
|---|---|
| Coût matière | somme, pour chaque ligne de la recette, de la quantité × le coût de la matière |
| Coût de revient | coût matière + main-d'œuvre + emballage |
| Prix de vente conseillé | coût de revient ÷ (1 − taux de marque cible ÷ 100) |
| Marge brute | prix de vente − coût de revient |
| Taux de marge | marge brute ÷ coût de revient |
| Taux de marque | marge brute ÷ prix de vente |

**Exemple.** Coût de revient 5 €, prix de vente 8 € : marge brute 3 €, taux de marge **60 %** (3 ÷ 5), taux de marque **37,5 %** (3 ÷ 8). Ce sont deux taux différents, ne les confondez pas. Avec un taux de marque cible de 40 %, le prix conseillé pour un coût de revient de 5 € est 5 ÷ 0,6 = 8,33 €.

Le taux de marque cible se règle dans **Paramètres** (de 0 à 99 %, 40 % au départ ; un seul taux pour tous les produits). Le statut d'un produit indique s'il est vendu à perte, sous le prix conseillé, ou si l'objectif est atteint (comparaison au centime).

Calculs théoriques. Ils n'intègrent pas automatiquement la TVA, les commissions de plateforme, les frais fixes ni les autres charges non renseignées.

Tous les montants sont en euros hors taxes, valorisés au **dernier coût saisi** : si vous modifiez le coût d'une matière, tous les coûts de revient et la valeur du stock changent immédiatement.

## 6. Production, vente, ajustement : ce que chacune fait sur le stock

- **Production** (section Production) : vous choisissez un produit et une quantité. L'application consomme les matières de la recette et ajoute les produits finis au stock. Elle affiche avant l'enregistrement une simulation (besoin, disponible, manque, stock après) et la quantité maximale fabricable. Si une matière manque, la production est **refusée en entier** : aucun stock n'est modifié, et le message liste toutes les matières manquantes.
- **Vente** (section Ventes) : retire des produits finis du stock. Elle **ne touche pas aux matières premières**, déjà décomptées à la production. Elle n'enregistre que la quantité (ni prix, ni chiffre d'affaires). Une vente supérieure au stock est refusée.
- **Ajustement** (bouton « Ajuster le stock » d'une matière ou d'un produit) : trois modes. « Ajouter » (réception), « Retirer » (perte, casse), « Définir la quantité réelle » (inventaire). Un ajustement ne modifie pas le coût d'achat : il se modifie sur la fiche de la matière.
- Le stock ne se modifie **que** par ces opérations (et par le stock initial saisi à la création). Chacune laisse une ligne dans l'**Historique**, avec le stock avant et après. Un mouvement ne peut être ni modifié ni annulé : une erreur se corrige par un ajustement inverse.
- Les produits finis se comptent en nombres entiers.

## 7. Comprendre les alertes

- **Stock normal** : le stock est au-dessus du seuil.
- **Stock bas** : le stock est **inférieur ou égal** au seuil.
- **Épuisé** : le stock est à 0, quel que soit le seuil.

Le tableau de bord liste les matières en alerte (les épuisées d'abord) avec l'écart au seuil, et un tableau de capacité indique, pour chaque produit, la quantité que vous pouvez fabriquer avec le stock actuel et la matière qui limite. Il n'y a pas d'alerte sur les produits finis.

## 8. Sauvegarder ses données

**Où sont vos données ?** Uniquement dans le stockage de votre navigateur, sur cet appareil. Elles peuvent être **perdues** si vous effacez les données de navigation, utilisez la navigation privée, changez de navigateur ou de profil, ou déplacez le dossier de l'application. Seule la **sauvegarde JSON** est une vraie sauvegarde.

- **Exporter** : section « Import et export », bouton « Exporter une sauvegarde JSON ». Un fichier `atelier-stock-calc-sauvegarde-…json` est téléchargé. Conservez-le en lieu sûr (clé USB, autre disque…). L'application ne peut pas vérifier que vous l'avez réellement conservé.
- **Importer** : choisissez ce fichier dans « Importer une sauvegarde JSON ». L'import **remplace toutes** les données actuelles (il n'y a pas de fusion) et demande une confirmation. Un fichier invalide est refusé avec la liste des problèmes, et vos données ne sont pas modifiées.
- **À quelle fréquence ?** Un rappel apparaît après 20 modifications ou 7 jours sans sauvegarde. En pratique : exportez après chaque séance de saisie importante, et toujours avant de charger une démonstration, d'importer, de purger ou d'effacer.
- Si le navigateur indique que le stockage est indisponible, un bandeau rouge l'annonce : rien ne sera conservé à la fermeture, exportez avant de quitter.
- Si deux onglets sont ouverts en même temps, la modification faite dans le second est refusée tant que la page n'est pas rechargée.
- Si les données enregistrées sont illisibles, l'application ne les écrase pas : elle propose de les télécharger, d'importer une sauvegarde ou de repartir d'un atelier vide.
- L'historique est limité à 2 000 mouvements. Quand il est plein, exportez une sauvegarde puis utilisez « Purger l'historique ancien… » (section Historique) ; les stocks ne sont pas modifiés.

## 9. Exporter vers un tableur (CSV)

Section « Import et export » : « Exporter l'inventaire des matières (CSV) » et « Exporter la liste des alertes (CSV) ». Les fichiers s'ouvrent dans Excel ou LibreOffice (séparateur point-virgule, virgule décimale, accents conservés). Ils sont destinés à la lecture : on ne peut pas les réimporter. Un texte commençant par `=`, `+`, `-` ou `@` est précédé d'une apostrophe visible dans le tableur : c'est voulu, pour qu'il ne soit pas interprété comme une formule.

Ces exports couvrent uniquement l'inventaire des matières et les alertes (ni les produits, ni l'historique).

## 10. Limites connues

- Un seul utilisateur, un seul appareil, un seul navigateur ; pas de synchronisation, pas de partage, pas de compte.
- Pour une page ouverte depuis un fichier, le rattachement du stockage dépend du navigateur : déplacer ou renommer le dossier peut faire apparaître un atelier vide. Ce comportement n'a pas été vérifié navigateur par navigateur. Certains navigateurs partagent ce stockage entre toutes les pages locales ; les données ne sont pas chiffrées.
- La capacité du stockage est limitée par le navigateur (quelques mégaoctets).
- Pas de TVA, de commissions, de frais fixes ni de frais de port : les marges sont théoriques. Valorisation au dernier coût saisi (pas de coût moyen ni de premier entré, premier sorti) ; l'historique ne conserve pas les coûts.
- Un seul taux de marque cible pour tous les produits. Pas de fabrication par lot avec rendement ni de taux de perte. Pas de recettes imbriquées (un produit fini ne peut pas entrer dans la recette d'un autre).
- Pas de lots, de dates de péremption ni de numéros de série : l'application ne répond à aucune obligation réglementaire de traçabilité (cosmétiques, alimentaire ou autre).
- Pas de suivi des achats, fournisseurs, commandes, clients, chiffre d'affaires ni facturation.
- Limites : 1 000 matières, 1 000 produits, 30 lignes par recette, 2 000 mouvements, fichier d'import de 5 Mo au plus, valeurs jusqu'à 1 000 000 000, six décimales.
- Interface en français uniquement, sans impression dédiée.
- Sur smartphone, l'interface s'adapte à la largeur de l'écran, mais ouvrir un fichier HTML local dépend du navigateur et du gestionnaire de fichiers : cet usage n'est pas garanti.
- Les tests automatiques ont été exécutés dans un navigateur de la famille Chromium sur ordinateur. Firefox, Excel et LibreOffice n'ont pas été vérifiés par ces tests.
- Aucune migration de format n'existe en version 1.0.0 : une sauvegarde d'un format plus récent est refusée.

## 11. Confidentialité

Atelier Stock Calc ne collecte aucune donnée personnelle et n'en transmet aucune : il n'émet aucune requête réseau, n'utilise aucun cookie ni service tiers. Vos données restent dans votre navigateur et dans les fichiers que vous exportez vous-même.

## 12. Licence d'utilisation

Atelier Stock Calc est édité par **Atelier Outils**. Il s'agit d'un logiciel **propriétaire** distribué en licence d'utilisation :

- **Autorisé** : utiliser l'application pour votre activité personnelle ou professionnelle, sur vos propres appareils, sans limite de durée ni de nombre de produits.
- **Interdit sans accord écrit de l'auteur** : redistribuer l'archive ou l'application, la revendre, la mettre à disposition d'un tiers, la publier sous votre nom ou en modifier le code pour le diffuser.
- **Garantie** : l'application est fournie « en l'état », sans garantie d'aucune sorte. Les calculs sont théoriques (voir la rubrique 9) : vérifiez-les avant toute décision de prix, de stock ou de déclaration.

Le prix libre (0 € minimum, 9 € suggérés) ne modifie pas ces conditions. Ce texte est une licence d'utilisation simplifiée ; il n'a pas été relu par un juriste.
