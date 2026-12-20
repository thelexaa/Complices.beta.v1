import type { Question } from '../core/mytho';

const W = (page: string) => ({ label: 'Wikipédia : ' + page.replace(/_/g, ' '), url: 'https://fr.wikipedia.org/wiki/' + page });

/** Free pack "Insolite". Demo content: each fact should be checked again before a public release. */
const FAITS: Omit<Question, 'kind' | 'pack'>[] = [
  { id: 'f-flamant', text: 'Les flamants roses doivent leur couleur à ___', truth: 'leur alimentation', truthAlt: ['ce qu’ils mangent', 'leur nourriture', 'la nourriture', 'les crevettes'], decoys: ['un gène rare', 'la boue des lacs salés', 'leurs plumes qui rouillent'], source: W('Flamant_rose') },
  { id: 'f-eiffel', text: 'En été, avec la chaleur, la tour Eiffel peut grandir de ___', truth: 'une quinzaine de centimètres', truthAlt: ['15 centimètres', '15 cm', 'quinze centimètres'], decoys: ['deux mètres', 'un étage entier', 'quarante centimètres'], source: W('Tour_Eiffel') },
  { id: 'f-loutre', text: 'Pour ne pas dériver en dormant, les loutres de mer ___', truth: 'se tiennent par la patte', decoys: ['dorment debout sur des rochers', "s'accrochent au dos des phoques", 'font des tours de garde'], source: W('Loutre_de_mer') },
  { id: 'f-miel', text: 'Dans des tombes égyptiennes, on a retrouvé ___ encore comestible', truth: 'du miel', decoys: ['du fromage', 'du pain', 'de la bière'], source: W('Miel') },
  { id: 'f-crevette', text: 'Le cœur de la crevette se trouve dans ___', truth: 'sa tête', decoys: ['sa queue', 'ses antennes', 'ses pattes'], source: W('Crevette') },
  { id: 'f-wombat', text: 'Le wombat est célèbre pour ses crottes en forme de ___', truth: 'cube', decoys: ['étoile', 'spirale', 'cœur'], source: W('Wombat') },
  { id: 'f-licorne', text: "L'animal national de l'Écosse est ___", truth: 'la licorne', decoys: ['le monstre du Loch Ness', 'le cerf', 'la vache Highland'], source: W('Licorne') },
  { id: 'f-suisse', text: "En Suisse, la loi interdit d'avoir un seul ___", truth: "cochon d'Inde", decoys: ['hamster', 'chat', 'tortue'], source: W('Cochon_d%27Inde') },
  { id: 'f-bluetooth', text: 'La technologie Bluetooth tient son nom ___', truth: "d'un roi viking", truthAlt: ['d’un roi danois', 'de Harald à la dent bleue', 'd’un roi'], decoys: ["d'une marque de dentifrice", "d'un fromage danois", "d'un cocktail finlandais"], source: W('Harald_à_la_Dent_bleue') },
  { id: 'f-ebay', text: 'Le tout premier objet vendu sur eBay était ___', truth: 'un pointeur laser cassé', decoys: ['une carte Pokémon', 'un ticket de métro', 'une chaussette dépareillée'], source: W('EBay') },
  { id: 'f-pieuvre', text: 'Une pieuvre possède ___ cœurs', truth: 'trois', truthAlt: ['3'], decoys: ['deux', 'cinq', 'huit'], source: W('Octopus_vulgaris') },
  { id: 'f-banane', text: 'Pour un botaniste, la banane est ___', truth: 'une baie', decoys: ['une graine géante', 'une noix', 'une légumineuse'], source: W('Banane') },
  { id: 'f-joconde', text: 'La Joconde a été volée au Louvre en ___', truth: '1911', decoys: ['1968', '1945', '1889'], source: W('Vol_de_La_Joconde') },
  { id: 'f-japon', text: 'Au Japon, on peut louer pour une journée ___', truth: 'un faux membre de sa famille', decoys: ['un samouraï garde du corps', 'un robot qui fait la queue à votre place', 'un sumo pour porter les courses'], source: W('Location_de_famille') },
  { id: 'f-koala', text: 'Les empreintes digitales des ___ ressemblent tant aux nôtres qu’elles pourraient tromper un enquêteur', truth: 'koalas', decoys: ['loutres', 'ratons laveurs', 'paresseux'], source: W('Koala') },
  { id: 'f-robot', text: 'Le mot « robot » vient d’un mot tchèque qui veut dire ___', truth: 'travail forcé', truthAlt: ['corvée', 'travail', 'servitude'], decoys: ['homme de fer', 'machine à penser', 'serviteur fidèle'], source: W('Robot') },
  { id: 'f-nz', text: "En Nouvelle-Zélande, il y a plus de ___ que d'habitants", truth: 'moutons', decoys: ['kiwis (les oiseaux)', 'lamas', 'terrains de rugby'], source: W('Nouvelle-Zélande') },
  { id: 'f-clown', text: 'Le poisson-clown naît ___', truth: 'mâle', decoys: ['aveugle', 'sans rayures', 'dans une coquille'], source: W('Poisson-clown') },
  { id: 'f-guerre', text: "La guerre la plus courte de l'histoire a duré environ ___", truth: '38 minutes', truthAlt: ['40 minutes', '45 minutes', 'trois quarts d’heure', 'moins d’une heure', 'une demi-heure'], decoys: ['deux jours', 'quatre heures', 'un quart d’heure'], source: W('Guerre_anglo-zanzibarite') },
  { id: 'f-dauphin', text: 'Les dauphins dorment ___', truth: 'avec la moitié du cerveau éveillée', decoys: ['sur le dos à la surface', 'jamais', 'accrochés aux algues'], source: W('Sommeil_unihémisphérique') },
  { id: 'f-ketchup', text: 'Dans les années 1830, le ketchup était vendu comme ___', truth: 'médicament', decoys: ['colle', 'teinture pour tissus', 'parfum'], source: W('Ketchup') },
  { id: 'f-orange', text: 'En français, la couleur orange a été nommée d’après ___', truth: 'le fruit', decoys: ['un prince néerlandais', 'un pigment indien', 'un coucher de soleil'], source: W('Orange_(couleur)') },
  { id: 'f-chat', text: 'Les chats ne peuvent pas sentir le goût ___', truth: 'sucré', decoys: ['salé', 'amer', 'acide'], source: W('Chat') },
  { id: 'f-girafe', text: "Une girafe a autant de vertèbres dans le cou qu'___", truth: 'un humain', truthAlt: ['un être humain', "l'homme", 'nous'], decoys: ['un serpent', 'une autruche', 'un cygne'], source: W('Girafe') },
  { id: 'f-pringles', text: "Une partie des cendres de l'inventeur de la boîte Pringles repose ___", truth: 'dans une boîte Pringles', decoys: ['avec un paquet de chips', 'sous son usine', 'dans un sachet de sel'], source: W('Pringles') },
  { id: 'f-webcam', text: 'La toute première webcam servait à surveiller ___', truth: 'une cafetière', decoys: ['un aquarium', "la porte d'un labo", 'un hamster'], source: W('Trojan_Room_coffee_pot') },
  { id: 'f-monopoly', text: 'Le jeu ancêtre du Monopoly a été inventé pour ___', truth: 'dénoncer les propriétaires', decoys: ['occuper les soldats', 'apprendre à compter aux enfants', 'promouvoir une banque'], source: W('Monopoly') },
  { id: 'f-liberte', text: 'À son arrivée à New York, la statue de la Liberté était ___', truth: 'cuivrée', truthAlt: ['couleur cuivre', 'brune', 'marron'], decoys: ['blanche', 'dorée', 'noire'], source: W('Statue_de_la_Liberté') },
  { id: 'f-hippo', text: 'Les hippopotames sécrètent un liquide rougeâtre qui protège leur peau ___', truth: 'du soleil', truthAlt: ['des coups de soleil', 'des UV'], decoys: ['du froid', 'des piqûres de serpent', 'de la boue'], source: W('Hippopotame_amphibie') },
  { id: 'f-croissant', text: 'Le croissant a été popularisé en France par ___', truth: 'un boulanger viennois', truthAlt: ['un boulanger autrichien', 'August Zang'], decoys: ['Marie-Antoinette', 'un pâtissier lyonnais', 'Napoléon'], source: W('Croissant_(viennoiserie)') },
];

const POTINS: Omit<Question, 'kind' | 'pack'>[] = [
  { id: 'p-excuse', text: 'La pire excuse que {nom} ait donnée pour annuler un plan : ___', decoys: ['mon chat a fait une crise de jalousie', 'je suis coincé dans un escape game', 'ma plante est malade'] },
  { id: 'p-surnom', text: "Le surnom de {nom} à l'école : ___", decoys: ['Poulpe', 'La Fusée', 'Monsieur Gruyère'] },
  { id: 'p-metier', text: 'Le métier dont {nom} rêvait à 8 ans : ___', decoys: ['dompteur de requins', 'présentateur météo', 'vendeur de glaces sur la Lune'] },
  { id: 'p-achat', text: "L'achat le plus inutile de {nom} : ___", decoys: ['un épluche-banane', 'une lampe en forme de pied', 'un abonnement à une salle jamais vue'] },
  { id: 'p-chanson', text: 'La chanson que {nom} connaît par cœur sans l’assumer : ___', decoys: ['le générique de Pokémon', 'un tube de l’Eurovision 2007', 'la Macarena en entier'] },
  { id: 'p-plat', text: 'Le plat que {nom} rate à chaque fois : ___', decoys: ['les pâtes', 'les œufs à la coque', 'le riz (toujours collé)'] },
  { id: 'p-phobie', text: 'La peur bizarre de {nom} : ___', decoys: ['les boutons de manchette', 'les pigeons qui marchent vite', 'les ascenseurs vitrés'] },
  { id: 'p-million', text: 'La première chose que {nom} ferait avec un million : ___', decoys: ['acheter une île minuscule', 'un toboggan dans le salon', 'rembourser son découvert'] },
  { id: 'p-cadeau', text: 'Le pire cadeau jamais reçu par {nom} : ___', decoys: ['une encyclopédie des nœuds', 'un pull avec son propre visage', 'un aspirateur'] },
  { id: 'p-star', text: 'La célébrité que {nom} dit avoir croisée : ___', decoys: ['Zidane dans une boulangerie', 'Céline Dion à un péage', 'Thomas Pesquet au supermarché'] },
  { id: 'p-pleurer', text: 'Le dernier truc qui a fait pleurer {nom} : ___', decoys: ['une pub de supermarché', 'un oignon', 'la fin d’une série'] },
  { id: 'p-appli', text: "L'appli que {nom} ouvre le plus : ___", decoys: ['la météo', 'la calculatrice', 'son appli de banque, par angoisse'] },
  { id: 'p-talent', text: 'Le talent caché de {nom} : ___', decoys: ['imiter un dauphin', 'plier une serviette en cygne', 'deviner les poids au gramme près'] },
  { id: 'p-mensonge', text: 'Le mensonge que {nom} a tenu le plus longtemps à ses parents : ___', decoys: ['j’ai arrêté le piano exprès', 'je dors chez un ami', 'le vase était déjà fêlé'] },
  { id: 'p-coupe', text: 'La pire coupe de cheveux de {nom} : ___', decoys: ['la mèche rose', 'le bol', 'la coupe au rasoir faite maison'] },
  { id: 'p-resto', text: 'Ce que {nom} commande toujours au resto : ___', decoys: ['le plat du jour sans regarder', 'des frites en plus', 'la même chose que la personne d’à côté'] },
  { id: 'p-film', text: 'Le film que {nom} peut revoir en boucle : ___', decoys: ['un vieux film de Noël', 'un documentaire sur les pingouins', 'une comédie des années 90'] },
  { id: 'p-honte', text: 'La plus grosse honte de {nom} en soirée : ___', decoys: ['s’est endormi sur le canapé à 22 h', 'a chanté faux au karaoké', 'a appelé l’hôte par le mauvais prénom'] },
  { id: 'p-reveil', text: 'La première chose que fait {nom} en se levant : ___', decoys: ['vérifier ses messages', 'parler à sa plante', 'faire trois pompes'] },
  { id: 'p-chien', text: 'Le nom que {nom} donnerait à un chien : ___', decoys: ['Gérard', 'Nugget', 'Patrick'] },
  { id: 'p-voyage', text: 'La destination de rêve de {nom} : ___', decoys: ['l’Islande en van', 'le Japon', 'un camping à Palavas'] },
  { id: 'p-manie', text: 'La manie de {nom} qui agace ses proches : ___', decoys: ['finir les phrases des autres', 'laisser trois gorgées dans chaque verre', 'chanter en mangeant'] },
  { id: 'p-job', text: 'Le pire job d’été de {nom} : ___', decoys: ['déguisé en mascotte', 'cueillir des fraises', 'distribuer des flyers sous la pluie'] },
  { id: 'p-objet', text: 'L’objet que {nom} garde depuis l’enfance : ___', decoys: ['un doudou lapin', 'une boîte de cartes Pokémon', 'un caillou porte-bonheur'] },
];

/** Paid pack "Potins & Dossiers". */
const DOSSIERS: Omit<Question, 'kind' | 'pack'>[] = [
  { id: 'd-date', text: 'Le pire premier rendez-vous de {nom} : ___', decoys: ['au bowling avec sa mère', 'dans un fast-food en panne', 'il/elle a pleuré au cinéma'] },
  { id: 'd-sms', text: 'Le message que {nom} regrette d’avoir envoyé : ___', decoys: ['« tu dors ? » à 3 h', 'un vocal de 7 minutes', 'un « je t’aime » au mauvais groupe'] },
  { id: 'd-crush', text: 'Le crush inavoué de {nom} à 15 ans : ___', decoys: ['son prof de sport', 'un chanteur de boys band', 'le/la voisin·e du dessus'] },
  { id: 'd-cv', text: 'Le plus gros arrangement sur le CV de {nom} : ___', decoys: ['« bilingue » en anglais', 'maîtrise d’Excel', 'capitaine de l’équipe de foot'] },
  { id: 'd-ex', text: "L'ex de {nom} résumé en trois mots : ___", decoys: ['gentil mais collant', 'beau mais bizarre', 'fan de crypto'] },
  { id: 'd-surnom', text: 'Le surnom que {nom} déteste qu’on lui donne : ___', decoys: ['Bébé', 'Le comptable', 'Tata'] },
  { id: 'd-stalk', text: 'La personne que {nom} a le plus espionnée sur les réseaux : ___', decoys: ['son ex', 'son patron', 'la nouvelle copine de son ex'] },
  { id: 'd-ghost', text: 'La pire façon dont {nom} a ghosté quelqu’un : ___', decoys: ['a changé de numéro', 'a dit partir vivre au Canada', 'a juste disparu en pleine conversation'] },
  { id: 'd-secret', text: 'Ce que {nom} n’a jamais osé avouer à sa famille : ___', decoys: ['a raté son permis trois fois', 'ne lit pas les livres offerts', 'déteste le plat de mamie'] },
  { id: 'd-pire', text: 'La phrase la plus gênante prononcée par {nom} en public : ___', decoys: ['« merci, toi aussi » au serveur', '« au revoir maman » à sa prof', 'un « je t’aime » en raccrochant au boulot'] },
];

/** Paid pack "Famille & fêtes". */
const FETES: Omit<Question, 'kind' | 'pack'>[] = [
  { id: 'x-caganer', text: 'En Catalogne, la crèche de Noël cache un petit personnage en train de ___', truth: 'faire caca', decoys: ['danser la sardane', 'dormir', 'manger une galette'], source: W('Caganer') },
  { id: 'x-kfc', text: 'Au Japon, le repas de Noël le plus populaire est ___', truth: 'du poulet frit de fast-food', decoys: ['des sushis en forme de sapin', 'du canard laqué', 'des ramens au chocolat'], source: W('Noël_au_Japon') },
  { id: 'x-balais', text: 'En Norvège, la veille de Noël, on cache ___ pour que les sorcières ne les volent pas', truth: 'les balais', decoys: ['les bottes', 'les clés', 'les casseroles'], source: W('Noël_en_Norvège') },
  { id: 'x-feve', text: 'Dans la galette des rois, la fève était à l’origine ___', truth: 'une vraie fève', decoys: ['une pièce d’or', 'un dé à coudre', 'une dent de lait'], source: W('Fève_(galette_des_rois)') },
  { id: 'x-islande', text: 'En Islande, le soir de Noël, on s’offre traditionnellement ___', truth: 'des livres', decoys: ['des chaussettes en laine', 'du poisson séché', 'des bougies'], source: W('Jólabókaflóð') },
  { id: 'x-cotillon', text: 'Le mot « cotillon » désignait d’abord ___', truth: 'un jupon', decoys: ['un marquis farceur', 'un village normand', 'une crécelle'], source: W('Cotillon') },
  { id: 'x-buche', text: 'La bûche de Noël rappelle une vieille tradition : ___', truth: 'brûler une grosse bûche dans la cheminée', decoys: ['offrir du bois aux voisins', 'sculpter un renne', 'cacher un cadeau dans un tronc'], source: W('Bûche_de_Noël') },
  { id: 'x-pfam', text: 'La tradition de Noël que la famille de {nom} ne rate jamais : ___', decoys: ['le loto du 24 au soir', 'la photo en pyjama assorti', 'la dispute sur la cuisson de la dinde'] },
  { id: 'x-pcadeau', text: 'Le cadeau de Noël que {nom} a fait semblant d’aimer : ___', decoys: ['un pull qui gratte', 'un coffret de savons', 'un livre de recettes au tofu'] },
];

export const QUESTIONS: Question[] = [
  ...FAITS.map((q) => ({ ...q, kind: 'fait' as const, pack: 'free' })),
  ...POTINS.map((q) => ({ ...q, kind: 'potin' as const, pack: 'free' })),
  ...DOSSIERS.map((q) => ({ ...q, kind: 'potin' as const, pack: 'dossiers' })),
  ...FETES.map((q) => ({ ...q, kind: (q.truth ? 'fait' : 'potin') as 'fait' | 'potin', pack: 'fetes' })),
];
