// Règles du plan national de numérotation, recopiées à la main depuis les textes officiels de l'Arcep.
// Elles ne se lisent pas automatiquement (PDF) : construire.mjs surveille la page « La numérotation »
// de l'Arcep et signale toute décision publiée après cette relecture (DECISIONS_LUES).
//
// Relecture du 15.12.2026 :
// - plan national de numérotation, version du 1er janvier 2026 (annexe 1 à la décision n° 2018-0881
//   modifiée, publiée avec la décision n° 2025-2215 du 27 novembre 2025) ;
// - décision n° 2019-0954 du 11 juillet 2019 (anciennes zones des numéros 01 à 05) ;
// - page « La numérotation » de l'Arcep (mise à jour le 14 septembre 2026) ;
// - fiche Service-public F33267 (vérifiée le 12 août 2026).
// Les textes sont écrits avec des espaces simples : construire.mjs applique la typographie française.

export const SOURCES_TEXTES = {
  plan: {
    nom: 'Arcep, plan national de numérotation, version du 1er janvier 2026 (décision n° 2025-2215)',
    url: 'https://www.arcep.fr/uploads/tx_gsavis/25-2215.pdf',
    licence: 'texte officiel, cité avec lien et non reproduit',
    date: '2026-01-01',
  },
  zones: {
    nom: 'Arcep, décision n° 2019-0954 du 11 juillet 2019 (fin des zones des numéros fixes)',
    url: 'https://www.arcep.fr/uploads/tx_gsavis/19-0954.pdf',
    licence: 'texte officiel, cité avec lien et non reproduit',
    date: '2019-07-11',
  },
  arcep: {
    nom: 'Arcep, « La numérotation » (portabilité, tarifs des numéros spéciaux)',
    url: 'https://www.arcep.fr/la-regulation/grands-dossiers-thematiques-transverses/la-numerotation.html',
    licence: 'texte officiel, cité avec lien et non reproduit',
    date: '2026-09-14',
  },
  servicePublic: {
    nom: 'Service-public, « Démarchage téléphonique abusif, spam vocal ou par SMS : que faire ? »',
    url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F33267',
    licence: 'texte officiel, cité avec lien et non reproduit',
    date: '2026-08-12',
  },
};

// Décisions présentes sur la page « La numérotation » de l'Arcep lors de la relecture.
// Une décision qui n'est pas dans cette liste déclenche une alerte (règles à relire).
export const PAGE_ARCEP = 'https://www.arcep.fr/la-regulation/grands-dossiers-thematiques-transverses/la-numerotation.html';
export const DECISIONS_LUES = [
  '05-1084', '05-1085', '05-1086', '07-0180', '12-0855', '13-1405', '15-1295', '16-0172', '18-0881', '19-0954',
  '21-0532', '22-1583', '22-2372', '23-1559', '23-1586-RDPI', '25-1302-RDPI', '25-2215',
];

// Territoires : code court → nom affiché. Les noms de la colonne « Territoire » du fichier MAJNUM
// sont rapprochés par TERRITOIRES_MAJNUM ; un nom inconnu est gardé tel quel.
export const TERRITOIRES = {
  M: 'France métropolitaine',
  GP: 'Guadeloupe, Saint-Martin et Saint-Barthélemy',
  GF: 'Guyane',
  MQ: 'Martinique',
  RE: 'La Réunion',
  YT: 'Mayotte',
  OI: 'La Réunion et océan Indien',
  PM: 'Saint-Pierre-et-Miquelon',
  N: 'Toute la France (numéro national)',
};
export const TERRITOIRES_MAJNUM = {
  metropole: 'M',
  guadeloupestmartinetstbarthelemy: 'GP',
  guyane: 'GF',
  martinique: 'MQ',
  lareunion: 'RE',
  mayotte: 'YT',
  lareunionoceanindien: 'OI',
  saintpierreetmiquelon: 'PM',
  national: 'N',
};

// Anciennes zones des numéros fixes de métropole (décision n° 2019-0954, tableau « Z »).
// Depuis le 1er janvier 2023, ces numéros sont des numéros polyvalents de tout le territoire.
export const ZONES = { 1: 'Île-de-France', 2: 'Nord-Ouest', 3: 'Nord-Est', 4: 'Sud-Est', 5: 'Sud-Ouest' };

// Groupes visuels (couleur sur le plan). Ordre = ordre de la légende.
export const GROUPES = [
  ['mobile', 'Mobile'],
  ['fixe', 'Fixe'],
  ['auto', 'Appels automatisés'],
  ['gratuit', 'Gratuit ou prix normal'],
  ['surtaxe', 'Surtaxé'],
  ['technique', 'Technique ou réservé'],
  ['hors', 'Hors du plan'],
];

const CAP_COURT = 'au plus 0,667 € par minute ou 2,500 € par appel en plus du prix normal, hors TVA';

// affichage : 'non' = le plan interdit de présenter ce numéro comme numéro d'appelant ;
// 'demarchage' = interdit comme numéro d'appelant d'un professionnel qui démarche ;
// 'rappel' = urgences (rappel par un centre d'urgence) ; absent = règles générales.
// auto : position vis-à-vis des appels automatisés ('oui' tranche dédiée, 'non' fixe ordinaire, 'mobile').
export const CATEGORIES = {
  polyvalent: {
    nom: 'Numéro fixe', groupe: 'fixe', auto: 'non', par: '2.3.6',
    sous: 'numéro « polyvalent » dans le plan de l’Arcep',
    texte: 'Il sert à un service téléphonique ou de messagerie.',
  },
  verifie: {
    nom: 'Numéro des appels automatisés', groupe: 'auto', auto: 'oui', par: '2.3.7',
    sous: 'numéro « polyvalent vérifié »',
    texte: 'Le plan permet aux systèmes automatisés d’appels et de messages d’afficher ces numéros, ce qu’il interdit pour les autres fixes et pour les mobiles, sauf exceptions. L’opérateur doit vérifier que le titulaire a autorisé chaque usage.',
  },
  interet: {
    nom: 'Numéro d’intérêt général', groupe: 'fixe', auto: 'non', par: '2.3.10',
    texte: 'Réservé aux organisations listées par un arrêté des ministres, pour des appels et messages d’intérêt général.',
  },
  plateforme: {
    nom: 'Numéro de plateforme technique', groupe: 'fixe', auto: 'non', par: '2.3.9',
    texte: 'Affecté à une plateforme technique, ou à un client qui passe par elle.',
  },
  'fixe-etendu': {
    nom: 'Numéro fixe à 13 ou 14 chiffres', groupe: 'fixe', par: '2.3.8',
    texte: 'Longueur étendue : il ne sert pas aux communications entre personnes, seulement à des services entre machines (M2M).',
  },
  mobile: {
    nom: 'Numéro mobile', groupe: 'mobile', auto: 'mobile', par: '2.3.4',
    texte: 'Il identifie une ligne mobile utilisée par une seule personne, pour ses appels et ses messages.',
  },
  'mobile-etendu': {
    nom: 'Mobile à 13 ou 14 chiffres', groupe: 'mobile', par: '2.3.5',
    sous: 'objets connectés (M2M)',
    texte: 'Réservé aux services entre machines, comme l’appel d’urgence des voitures, les ascenseurs ou la téléassistance. Il ne sert pas aux communications entre personnes.',
  },
  gratuit: {
    nom: 'Numéro spécial gratuit', groupe: 'gratuit', par: '2.4.3',
    tarif: 'Gratuit pour l’appelant.',
  },
  banalise: {
    nom: 'Numéro spécial au prix d’un appel normal', groupe: 'gratuit', par: '2.4.4',
    tarif: 'Prix d’un appel normal, c’est-à-dire d’un appel vers un fixe de métropole en 01 à 05 ou 09.',
  },
  'majore-081': {
    nom: 'Numéro spécial surtaxé', groupe: 'surtaxe', par: '2.4.5', sous: '081',
    tarif: 'Prix d’un appel normal, plus au plus 0,050 € par minute ou 0,125 € par appel, hors TVA.',
    texte: 'Un message gratuit annonce le prix au début de l’appel (arrêté du 10 juin 2009).',
  },
  'majore-082': {
    nom: 'Numéro spécial surtaxé', groupe: 'surtaxe', par: '2.4.5', sous: '082',
    tarif: 'Prix d’un appel normal, plus au plus 0,167 € par minute ou 0,417 € par appel, hors TVA.',
    texte: 'Un message gratuit annonce le prix au début de l’appel (arrêté du 10 juin 2009).',
  },
  'majore-089': {
    nom: 'Numéro spécial surtaxé', groupe: 'surtaxe', par: '2.4.5', sous: '089', affichage: 'non',
    tarif: 'Prix d’un appel normal, plus au plus 0,667 € par minute ou 2,500 € par appel, hors TVA.',
    texte: 'Un message gratuit annonce le prix au début de l’appel (arrêté du 10 juin 2009).',
  },
  'majore-0895': {
    nom: 'Numéro spécial surtaxé', groupe: 'surtaxe', par: '2.4.5', sous: '0895', affichage: 'non',
    tarif: 'Prix d’un appel normal, plus au plus 0,667 € par minute ou 2,500 € par appel, hors TVA.',
    texte: 'Un message gratuit annonce le prix au début de l’appel (arrêté du 10 juin 2009). Les 0895 sont réservés aux services que leurs éditeurs veulent rendre inaccessibles quand un contrôle parental est activé.',
  },
  donnees: {
    nom: 'Numéro de services de données', groupe: 'surtaxe', par: '2.4.6', sous: '0836',
    tarif: 'Prix d’un appel normal, plus un supplément dont le montant est libre.',
    texte: 'Catégorie supprimée au 1er janvier 2031.',
  },
  'internet-0860': {
    nom: 'Accès à internet par ligne téléphonique', groupe: 'surtaxe', par: '2.4.7', sous: '0860',
    tarif: 'Au plus 0,050 € par minute pour l’appelant, hors TVA.',
    texte: 'Catégorie supprimée au 1er janvier 2031.',
  },
  'internet-0868': {
    nom: 'Accès à internet par ligne téléphonique', groupe: 'surtaxe', par: '2.4.7', sous: '0868',
    tarif: 'Tarif libre.',
    texte: 'Catégorie supprimée au 1er janvier 2031.',
  },
  technique: {
    nom: 'Numéro technique', groupe: 'technique', par: '2.5.2', affichage: 'non',
    texte: 'Préfixe de routage, d’itinérance ou d’usage interne : ce n’est pas un numéro d’abonné. Il ne peut ni être appelé, ni s’afficher lors d’un appel.',
  },
  fiction: {
    nom: 'Numéro réservé aux œuvres audiovisuelles', groupe: 'technique', par: '2.5.12', affichage: 'non',
    texte: 'L’Arcep garde ces numéros pour les films et les séries qui en ont besoin. Ils ne sont attribués à aucun opérateur.',
  },
  reserve: {
    nom: 'Tranche en réserve', groupe: 'technique', par: '2.3.4 et 2.3.6', affichage: 'non',
    texte: 'Tranche gardée par l’Arcep pour de futurs besoins, notamment de l’outre-mer.',
  },
  'non-prevu': {
    nom: 'Hors du plan', groupe: 'hors', affichage: 'non',
    texte: 'Ces chiffres ne correspondent à aucune catégorie du plan de numérotation.',
  },
  // Numéros courts
  urgence: {
    nom: 'Numéro d’urgence', groupe: 'gratuit', par: '2.4.13', affichage: 'rappel',
    tarif: 'Gratuit, depuis tous les réseaux.',
    texte: 'La liste des numéros d’urgence est fixée par l’Arcep (décision n° 02-1179).',
  },
  'reserve-urgence': {
    nom: 'Réserve pour de futurs numéros d’urgence', groupe: 'technique', par: '2.4.13', affichage: 'non',
    texte: 'Les numéros de la forme 19X qui ne sont pas des urgences sont gardés en réserve.',
  },
  'interet-court': {
    nom: 'Numéro court d’intérêt général', groupe: 'gratuit', par: '2.4.15',
    tarif: 'Gratuit.',
    texte: 'Prêté à un organisme qui fait appel à la générosité du public, pour un événement de 7 jours au plus.',
  },
  harmonise: {
    nom: 'Numéro européen à valeur sociale (116)', groupe: 'gratuit', par: '2.4.14',
    tarif: 'Gratuit.',
    texte: 'Numéro harmonisé dans toute l’Union européenne, pour un service à valeur sociale.',
  },
  nfb: {
    nom: 'Numéro court de service lié à la ligne', groupe: 'gratuit', par: '2.4.8',
    tarif: 'Gratuit, quel que soit le réseau.',
    texte: 'Il n’est attribué à aucun opérateur : chaque opérateur le propose à ses abonnés quand il offre le service.',
  },
  'court-gratuit': {
    nom: 'Numéro court gratuit', groupe: 'gratuit', par: '2.4.9', sous: '30PQ ou 31PQ',
    tarif: 'Gratuit.',
  },
  generaliste: {
    nom: 'Numéro court', groupe: 'surtaxe', par: '2.4.10', sous: '32PQ, 34PQ, 36PQ ou 39PQ', affichage: 'demarchage',
    tarif: `Gratuit, au prix d’un appel normal ou surtaxé : ${CAP_COURT}.`,
  },
  assistance: {
    nom: 'Numéro court d’assistance opérateur', groupe: 'surtaxe', par: '2.4.11', sous: '10YT',
    tarif: `Gratuit, au prix d’un appel normal ou surtaxé : ${CAP_COURT}.`,
    texte: 'Service d’un opérateur pour ses abonnés, ou pour les personnes intéressées par ses offres.',
  },
  renseignements: {
    nom: 'Renseignements téléphoniques (118)', groupe: 'surtaxe', par: '2.4.12', affichage: 'demarchage',
    tarif: `Gratuit, au prix d’un appel normal ou surtaxé : ${CAP_COURT}.`,
    texte: 'Seul usage permis : obtenir les coordonnées téléphoniques d’un abonné, et être mis en relation avec lui.',
  },
  transporteur: {
    nom: 'Préfixe de choix du transporteur', groupe: 'technique', par: '2.5.4', sous: '16XY', affichage: 'non',
    texte: 'Composé avant un numéro, il fait passer l’appel par un autre opérateur longue distance. Ce n’est pas un numéro à appeler seul.',
  },
  'court-inconnu': {
    nom: 'Numéro court hors du plan', groupe: 'hors', affichage: 'non',
    texte: 'Le plan de numérotation de l’Arcep ne prévoit pas ce numéro court.',
  },
};

// Services des numéros courts à fonctionnalité banalisée (plan, § 2.4.8 d).
export const NFB = {
  3008: 'Information gratuite sur les tarifs',
  3170: 'Activer le secret permanent (numéro masqué)',
  3171: 'Désactiver le secret permanent',
  3172: 'Activer le secret pour le prochain appel',
  3173: 'Désactiver le secret pour le prochain appel',
  3174: 'Suivi de la consommation',
  3175: 'Messagerie vocale',
  3179: 'Information gratuite pour garder son numéro en changeant d’opérateur',
  3176: 'Réservé pour une utilisation ultérieure',
  3177: 'Réservé pour une utilisation ultérieure',
  3178: 'Réservé pour une utilisation ultérieure',
};

// Numéros courts connus hors du plan de l'Arcep, cités par une source officielle.
export const COURTS_CONNUS = {
  33700: { texte: 'C’est le service officiel de signalement des spams vocaux et des spams par SMS, d’après Service-public.', source: 'servicePublic' },
};

// Plages de numéros courts : [début, fin, longueur, catégorie]. Les urgences et les numéros à
// fonctionnalité banalisée viennent du fichier MAJNFB et passent avant ces plages.
export const PLAGES_COURTES = [
  [110, 111, 3, 'interet-court'], [113, 113, 3, 'interet-court'], [117, 117, 3, 'interet-court'],
  [190, 199, 3, 'reserve-urgence'],
  [1000, 1099, 4, 'assistance'],
  [1600, 1615, 4, 'transporteur'], [1617, 1699, 4, 'transporteur'],
  [3000, 3007, 4, 'court-gratuit'], [3009, 3169, 4, 'court-gratuit'], [3180, 3199, 4, 'court-gratuit'],
  [3008, 3008, 4, 'nfb'], [3170, 3179, 4, 'nfb'],
  [3200, 3299, 4, 'generaliste'], [3400, 3499, 4, 'generaliste'], [3600, 3699, 4, 'generaliste'], [3900, 3999, 4, 'generaliste'],
  [116000, 116999, 6, 'harmonise'],
  [118000, 118099, 6, 'renseignements'], [118200, 118999, 6, 'renseignements'],
];

// Règles des numéros longs : [préfixe, catégorie, territoire?]. La règle au préfixe le plus long l'emporte.
const R = [];
const ajouter = (cat, terr, ...prefixes) => { for (const p of prefixes) R.push(terr ? [p, cat, terr] : [p, cat]); };
const plage = (de, a) => { // '0100', '0104' → ['0100', …, '0104']
  const out = [];
  for (let n = Number(de); n <= Number(a); n++) out.push(String(n).padStart(de.length, '0'));
  return out;
};

// Familles (plan, § 2.3 et 2.4 ; page « La numérotation » de l'Arcep)
ajouter('polyvalent', null, '01', '02', '03', '04', '05', '09');
ajouter('mobile', null, '06', '07');
ajouter('non-prevu', null, '08', '070', '071', '072');

// Mobiles d'outre-mer (§ 2.3.4)
ajouter('mobile', 'GP', '0690', '0691');
ajouter('mobile', 'GF', '0694');
ajouter('mobile', 'MQ', '0696', '0697');
ajouter('mobile', 'RE', '0692', '0693');
ajouter('mobile', 'YT', '0639');
ajouter('mobile', 'PM', ...plage('070840', '070845'), ...plage('070850', '070855'));
ajouter('reserve', null, '079');
// Mobiles de longueur étendue (§ 2.3.5)
ajouter('mobile-etendu', 'M', ...plage('07000', '07004'));
ajouter('mobile-etendu', 'GP', '07005');
ajouter('mobile-etendu', 'GF', '07006');
ajouter('mobile-etendu', 'MQ', '07007');
ajouter('mobile-etendu', 'YT', '07008');
ajouter('mobile-etendu', 'RE', '07009');

// Polyvalents d'outre-mer et réserve (§ 2.3.6)
ajouter('polyvalent', 'GP', '0590', '0591', '09760', '09761', '09768');
ajouter('polyvalent', 'GF', '0594', '09764', '09765');
ajouter('polyvalent', 'MQ', '0596', '0597', '09766', '09767');
ajouter('polyvalent', 'RE', '0262', '0263', '09762', '09763');
ajouter('polyvalent', 'YT', '0269', '09769', '09900');
ajouter('polyvalent', 'PM', ...plage('05080', '05085'), ...plage('05087', '05089'), ...plage('050861', '050869'));
ajouter('reserve', null, '0264', '0592', '0593', '0595', '0599', ...plage('02680', '02686'), ...plage('05980', '05984'), ...plage('059865', '059869'));
// Polyvalents vérifiés : appels et messages automatisés (§ 2.3.7)
ajouter('verifie', 'M', '0162', '0163', '0270', '0271', '0377', '0378', '0424', '0425', '0568', '0569', '0948', '0949');
ajouter('verifie', 'GP', '05987', '09475');
ajouter('verifie', 'GF', '05988', '09476');
ajouter('verifie', 'MQ', '05989', '09477');
ajouter('verifie', 'RE', '02688', '09479');
ajouter('verifie', 'YT', '02689', '09478');
// Polyvalents de longueur étendue (§ 2.3.8)
ajouter('fixe-etendu', 'M', ...plage('09010', '09014'));
ajouter('fixe-etendu', 'GP', '09015');
ajouter('fixe-etendu', 'GF', '09016');
ajouter('fixe-etendu', 'MQ', '09017');
ajouter('fixe-etendu', 'OI', '09018', '09019');
// Plateformes techniques (§ 2.3.9)
ajouter('plateforme', 'M', '0937', '0938', ...plage('09390', '09394'));
ajouter('plateforme', 'GP', '09395');
ajouter('plateforme', 'GF', '09396');
ajouter('plateforme', 'MQ', '09397');
ajouter('plateforme', 'YT', '09398');
ajouter('plateforme', 'RE', '09399');
// Intérêt général (§ 2.3.10)
ajouter('interet', 'M', '01510', '02810', '03410', '04410', '05410', '09410');
ajouter('interet', 'GP', ...plage('059850', '059854'), '094700', '094701');
ajouter('interet', 'GF', ...plage('059855', '059859'), '094702', '094703');
ajouter('interet', 'MQ', ...plage('059860', '059864'), '094704', '094705');
ajouter('interet', 'RE', ...plage('026870', '026874'), '094706', '094707');
ajouter('interet', 'YT', ...plage('026875', '026879'), '094708', '094709');
ajouter('interet', 'PM', '050860');

// Numéros spéciaux (§ 2.4.3 à 2.4.7)
ajouter('gratuit', 'N', ...plage('0800', '0805'));
ajouter('banalise', 'N', ...plage('0806', '0809'));
ajouter('majore-081', 'N', '081');
ajouter('majore-082', 'N', '082');
ajouter('majore-089', 'N', '089');
ajouter('majore-0895', 'N', '0895');
ajouter('donnees', 'N', '0836');
ajouter('internet-0860', 'N', '0860');
ajouter('internet-0868', 'N', '0868');

// Numéros techniques (§ 2.5) : routage, itinérance (MSRN), réseau privé virtuel, usage interne
ajouter('technique', null,
  ...plage('0100', '0104'), ...plage('0106', '0109'), ...plage('0200', '0209'), ...plage('0300', '0309'), ...plage('0400', '0409'), ...plage('0500', '0507'),
  ...plage('0509', '0515'), ...plage('05220', '05224'), ...plage('05230', '05234'), ...plage('0526', '0530'),
  '0900', '0999', ...plage('06000', '06009'), ...plage('0653', '0655'),
  ...plage('070846', '070849'), ...plage('070856', '070859'), '07090', '07091', '07092', '07093',
  '0840', '0841', '0842', '0843', '0844', '0845', '085');
// Œuvres audiovisuelles (§ 2.5.12)
ajouter('fiction', null, '019900', '026191', '035301', '046571', '053649', '063998');

export const REGLES = R;

// Libellé court de chaque ligne du plan (premier chiffre après le 0).
export const LIGNES = {
  1: 'Fixes · Île-de-France', 2: 'Fixes · Nord-Ouest', 3: 'Fixes · Nord-Est', 4: 'Fixes · Sud-Est', 5: 'Fixes · Sud-Ouest',
  6: 'Mobiles', 7: 'Mobiles', 8: 'Numéros spéciaux', 9: 'Fixes en 09',
};
